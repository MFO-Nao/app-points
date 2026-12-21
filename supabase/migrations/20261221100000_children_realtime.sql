-- US-57: a child added on one parent's phone appears live on the other's (the native app, ADR 0034).
-- Realtime applies row level security to new rows: each parent only hears about the children of
-- their own family. The web app does not listen: it reads the children again when it comes back
-- to the foreground (ADR 0008), so this changes nothing for it.
alter publication supabase_realtime add table public.children;
