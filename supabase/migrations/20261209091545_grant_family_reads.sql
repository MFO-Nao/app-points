-- Recent Supabase projects no longer grant new tables to the API roles by default, so
-- signed-in parents could not read their family at all. Grant the reads explicitly;
-- row level security still limits them to the parent's own family.
grant select on public.families, public.family_members to authenticated;
