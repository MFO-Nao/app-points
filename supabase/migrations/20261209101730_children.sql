-- US-09: each child belongs to a family; both parents see the same children.
-- The color is a palette id from src/config/game.ts, checked by the app (game values
-- live only in game.ts), so the database only requires a non-empty id.

create table public.children (
  id uuid primary key default gen_random_uuid(),
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  -- Same rule as src/domain/child.ts: trimmed, 1 to 30 characters.
  first_name text not null
    check (char_length(first_name) between 1 and 30 and first_name = btrim(first_name)),
  color text not null check (color ~ '^[a-z]+$'),
  created_at timestamptz not null default now()
);

create index children_family_id_idx on public.children (family_id);

alter table public.children enable row level security;

-- Explicit rights, whatever the project's default grants: parents read and add, nothing else.
revoke all on public.children from anon, authenticated;
grant select, insert on public.children to authenticated;

create policy "Parents see the children of their own family"
  on public.children for select to authenticated
  using (family_id = public.my_family_id());

create policy "Parents add children to their own family"
  on public.children for insert to authenticated
  with check (family_id = public.my_family_id());
