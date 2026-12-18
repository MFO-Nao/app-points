import { beforeAll, describe, expect, it } from "vitest";
import { CHILDREN_RAISED } from "@/data/childrenRepository";
import { FAMILY_RAISED } from "@/data/familyRepository";
import { MEALS_RAISED } from "@/data/mealsRepository";
import { MISSIONS_RAISED } from "@/data/missionsRepository";
import { GUARD_MESSAGES } from "@/data/result";
import { ROUTINES_RAISED } from "@/data/routinesRepository";
import { SLEEPS_RAISED } from "@/data/sleepsRepository";
import { createDatabase } from "./supabaseHarness";

/**
 * The SQL functions tell the app what went wrong with a message (`raise exception 'family_full'`),
 * which a repository turns into something the screen can explain. A message renamed on one side
 * only would show as « Un problème est survenu ».
 */

/** Every message the database raises now: in the functions as the migrations left them. */
let raised: string[];
/** Every `raise exception`, read or not: one the pattern cannot read must not slip through. */
let raises: number;

beforeAll(async () => {
  // Building the database takes seconds: in a hook, whose time limit is longer than a test's.
  const db = await createDatabase("closed");
  const { rows } = await db.query<{ source: string }>(
    `select p.prosrc as source from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'`,
  );
  const sources = rows.map(({ source }) => source);
  const messages = sources.flatMap((source) =>
    [...source.matchAll(/raise\s+exception\s+'([^']+)'/gi)].map((match) => match[1]),
  );
  raises = sources.reduce(
    (sum, source) => sum + (source.match(/raise\s+exception/gi) ?? []).length,
    0,
  );
  raised = messages;
});

// Several repositories may translate the same message (child_gone): each is counted once.
const translated = [
  ...new Set([
    ...Object.keys(FAMILY_RAISED),
    ...Object.keys(CHILDREN_RAISED),
    ...Object.keys(MISSIONS_RAISED),
    ...Object.keys(MEALS_RAISED),
    ...Object.keys(SLEEPS_RAISED),
    ...Object.keys(ROUTINES_RAISED),
  ]),
];

describe("messages raised by the database", () => {
  it("are each translated by a repository, or listed as a guard the app never trips", () => {
    expect(raised).toHaveLength(raises);
    expect([...new Set(raised)].sort()).toEqual([...translated, ...GUARD_MESSAGES].sort());
  });

  it("are never both translated and listed as a guard", () => {
    expect(translated.filter((message) => GUARD_MESSAGES.includes(message as never))).toEqual([]);
  });
});
