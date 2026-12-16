# Data layer

The only place allowed to import Supabase (enforced by ESLint). Exposes typed repositories (types generated from the database, Zod validation at the boundaries). UI code calls these repositories, never Supabase directly.

Every repository answers a `Result<T, F>` (`result.ts`): a value, or why it could not, in terms the screen can explain. `request()` sends a PostgREST request and handles what any request can do wrong: never reaching the server (`network`), a message raised by an SQL function (translated with the repository's `…_RAISED` table), or any other error (`unknown`). `parse()` checks the data with a Zod schema. `supabase/tests/raisedMessages.test.ts` checks that the messages the database raises and those the repositories translate are the same.
