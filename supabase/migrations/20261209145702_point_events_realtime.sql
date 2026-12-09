-- US-11: points given on one phone show up on the other. Supabase Realtime sends the changes of
-- the tables in this publication, and applies row level security: each parent only hears about
-- the points of their own family.
alter publication supabase_realtime add table public.point_events;
