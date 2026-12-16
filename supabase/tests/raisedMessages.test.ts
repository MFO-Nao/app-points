import { describe, expect, it } from "vitest";
import { CHILDREN_RAISED } from "@/data/childrenRepository";
import { FAMILY_RAISED } from "@/data/familyRepository";
import { GUARD_MESSAGES } from "@/data/result";
import { createDatabase } from "./supabaseHarness";

/**
 * The SQL functions tell the app what went wrong with a message (`raise exception 'family_full'`),
 * which a repository turns into something the screen can explain. A message renamed on one side
 * only would show as « Un problème est survenu ».
 */

/** Every message the database raises now: in the functions as the migrations left them. */
async function raisedByDatabase(): Promise<string[]> {
  const db = await createDatabase("closed");
  const { rows } = await db.query<{ source: string }>(
    `select p.prosrc as source from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'`,
  );
  const messages = rows.flatMap(({ source }) =>
    [...source.matchAll(/raise exception '([a-z_]+)'/g)].map((match) => match[1]),
  );
  return [...new Set(messages)].sort();
}

const translated = [...Object.keys(FAMILY_RAISED), ...Object.keys(CHILDREN_RAISED)];

describe("messages raised by the database", () => {
  it("are each translated by a repository, or listed as a guard the app never trips", async () => {
    expect(await raisedByDatabase()).toEqual([...translated, ...GUARD_MESSAGES].sort());
  });

  it("are never both translated and listed as a guard", () => {
    expect(translated.filter((message) => GUARD_MESSAGES.includes(message as never))).toEqual([]);
  });
});
