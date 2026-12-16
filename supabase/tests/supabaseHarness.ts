import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const migrationsDir = join(import.meta.dirname, "..", "migrations");

/**
 * How a Supabase project hands new tables and functions to the API roles:
 * - "open": older projects grant everything in public to anon and authenticated, so a
 *   missing revoke leaves a hole;
 * - "closed": recent projects grant nothing on new tables, so a missing grant leaves
 *   parents unable to read their own data.
 * Migrations must be right in both, so the tests run in both.
 */
export const GRANT_MODES = ["open", "closed"] as const;
export type GrantMode = (typeof GRANT_MODES)[number];

const OPEN_DEFAULT_GRANTS = `
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

/** The parts of a Supabase database the migrations rely on: auth, the API roles, Realtime. */
const SUPABASE_BASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create table auth.audit_log_entries (id uuid primary key default gen_random_uuid(), payload json);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create publication supabase_realtime;
`;

const migrationFiles = () =>
  readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

/** Applies migrations in file name order: those whose name passes `selected`. */
export async function migrate(db: PGlite, selected: (file: string) => boolean = () => true) {
  for (const file of migrationFiles().filter(selected)) {
    await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  }
}

/**
 * A fresh database with every migration applied, or only those `selected`, to see what a later one
 * does to the rows already there.
 */
export async function createDatabase(
  mode: GrantMode,
  selected?: (file: string) => boolean,
): Promise<PGlite> {
  // A database with every migration is built once per test file and mode, then each test starts
  // from a fresh copy of it: about 150 ms instead of a second to replay every migration.
  if (!selected) return new PGlite({ loadDataDir: await migratedSnapshot(mode) });
  return build(mode, selected);
}

async function build(mode: GrantMode, selected?: (file: string) => boolean): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_BASE);
  if (mode === "open") await db.exec(OPEN_DEFAULT_GRANTS);
  await migrate(db, selected);
  return db;
}

const snapshots = new Map<GrantMode, Promise<Blob>>();

/** The data directory of a database with every migration applied, built on first use. */
function migratedSnapshot(mode: GrantMode): Promise<Blob> {
  let snapshot = snapshots.get(mode);
  if (!snapshot) {
    snapshot = build(mode).then(async (db) => {
      const data = await db.dumpDataDir("none");
      await db.close();
      return data;
    });
    snapshots.set(mode, snapshot);
  }
  return snapshot;
}

export async function createUser(db: PGlite, id: string): Promise<string> {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  return id;
}

/**
 * Runs queries as a signed-in parent, the way PostgREST does: role authenticated
 * and the user id in the JWT claims. Pass null for a visitor with the anon key.
 */
export async function as<T>(
  db: PGlite,
  userId: string | null,
  run: (tx: Pick<PGlite, "query">) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    return run(tx);
  });
}
