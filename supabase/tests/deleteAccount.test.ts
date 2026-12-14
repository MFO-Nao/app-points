import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

let db: PGlite;
let code: string;

async function createFamily(userId: string): Promise<string> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ code: string }>("select code from public.create_family()");
    return rows[0].code;
  });
}

const join = (userId: string, familyCode: string) =>
  as(db, userId, (tx) => tx.query("select public.join_family($1)", [familyCode]));

async function addChild(userId: string, firstName: string) {
  await as(db, userId, (tx) =>
    tx.query("insert into children (first_name, color) values ($1, 'mint')", [firstName]),
  );
}

const give = (userId: string, firstName: string) =>
  as(db, userId, (tx) =>
    tx.query(
      "insert into point_events (child_id, points, reason) select id, 10, 'A mis la table' from children where first_name = $1",
      [firstName],
    ),
  );

const deleteAccount = (userId: string | null) =>
  as(db, userId, (tx) => tx.query("select public.delete_account()"));

/** What the database really holds, read as its owner: row level security hides nothing. */
async function stored() {
  const { rows } = await db.query(
    `select
       (select array_agg(id::text order by id) from auth.users) as users,
       (select count(*)::int from families) as families,
       (select count(*)::int from family_members) as members,
       (select coalesce(array_agg(first_name order by first_name), '{}') from children) as children,
       (select coalesce(array_agg(given_by::text order by given_by), '{}') from point_events) as givers`,
  );
  return rows[0];
}

describe.each(GRANT_MODES)("delete_account on a project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL, DAVE]) await createUser(db, user);
    // Alice and Bob share Léa and both gave her points; Carol is alone with Zoé; Dave has no family.
    code = await createFamily(ALICE);
    await join(BOB, code);
    await createFamily(CAROL);
    await addChild(ALICE, "Léa");
    await addChild(CAROL, "Zoé");
    await give(ALICE, "Léa");
    await give(BOB, "Léa");
    await give(CAROL, "Zoé");
  });

  it("leaves the family to the other parent, whose points keep their giver", async () => {
    await deleteAccount(ALICE);
    expect(await stored()).toEqual({
      users: [BOB, CAROL, DAVE],
      families: 2,
      members: 2,
      children: ["Léa", "Zoé"],
      // Alice's points stay, without her.
      givers: [BOB, CAROL, null],
    });
    const { rows } = await as(db, BOB, (tx) => tx.query("select total from child_points"));
    expect(rows).toMatchObject([{ total: expect.anything() }]);
    expect(Number((rows[0] as { total: unknown }).total)).toBe(20);
  });

  it("makes room for a new parent with the same code", async () => {
    await deleteAccount(ALICE);
    await join(DAVE, code);
    const { rows } = await as(db, DAVE, (tx) => tx.query("select first_name from children"));
    expect(rows).toEqual([{ first_name: "Léa" }]);
  });

  it("deletes everything with the last parent, and nothing of other families", async () => {
    await deleteAccount(ALICE);
    await deleteAccount(BOB);
    expect(await stored()).toEqual({
      users: [CAROL, DAVE],
      families: 1,
      members: 1,
      children: ["Zoé"],
      givers: [CAROL],
    });
  });

  it("works for a parent without a family, and can be asked for twice", async () => {
    await deleteAccount(DAVE);
    await deleteAccount(DAVE);
    expect(await stored()).toMatchObject({ users: [ALICE, BOB, CAROL], families: 2, members: 3 });
  });

  it("forgets the parent in the sign-in log, where their e-mail address is written", async () => {
    for (const [id, email] of [
      [ALICE, "alice@example.com"],
      [BOB, "bob@example.com"],
    ]) {
      await db.query("insert into auth.audit_log_entries (payload) values ($1)", [
        JSON.stringify({ action: "login", actor_id: id, actor_username: email }),
      ]);
    }
    await deleteAccount(ALICE);
    const { rows } = await db.query(
      "select payload ->> 'actor_username' as email from auth.audit_log_entries",
    );
    expect(rows).toEqual([{ email: "bob@example.com" }]);
  });

  it("is refused to visitors", async () => {
    await expect(deleteAccount(null)).rejects.toThrow(/permission denied/);
    expect(await stored()).toMatchObject({ users: [ALICE, BOB, CAROL, DAVE] });
  });
});
