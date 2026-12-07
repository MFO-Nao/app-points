# Data layer

The only place allowed to import Supabase (enforced by ESLint). Exposes typed repositories (types generated from the database, Zod validation at the boundaries). UI code calls these repositories, never Supabase directly.
