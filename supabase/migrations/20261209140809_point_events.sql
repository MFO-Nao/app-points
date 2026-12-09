-- US-10: every point given is a row, so totals survive a change of phone.
-- Points only add up: no update and no delete (undoing within 5 minutes comes with US-12).
-- The category is an id from src/config/game.ts (game values live only in game.ts), and the
-- points are stored with it, so changing the scale never rewrites what a child has earned.

-- Lets point_events require a child of the same family through a foreign key.
alter table public.children add constraint children_id_family_id_key unique (id, family_id);

create table public.point_events (
  id uuid primary key default gen_random_uuid(),
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  child_id uuid not null,
  category_id text not null check (category_id ~ '^[a-z]+(-[a-z]+)*$'),
  points integer not null check (points > 0),
  -- The parent who gave the points, filled from the session.
  given_by uuid default auth.uid() references auth.users (id) on delete set null,
  given_at timestamptz not null default now(),
  -- The child must belong to the same family as the points.
  foreign key (child_id, family_id) references public.children (id, family_id) on delete cascade
);

create index point_events_family_id_given_at_idx on public.point_events (family_id, given_at);
create index point_events_child_id_idx on public.point_events (child_id);

alter table public.point_events enable row level security;

-- Explicit rights, whatever the project's default grants: parents read and add, nothing else.
-- They send only the child, the category and the points: the family, the parent and the time
-- come from the database, so a point cannot be backdated (the undo rule of US-12 relies on it).
revoke all on public.point_events from anon, authenticated;
grant select on public.point_events to authenticated;
grant insert (child_id, category_id, points) on public.point_events to authenticated;

create policy "Parents see the points of their own family"
  on public.point_events for select to authenticated
  using (family_id = public.my_family_id());

create policy "Parents give points to their own family, in their own name"
  on public.point_events for insert to authenticated
  with check (family_id = public.my_family_id() and given_by = auth.uid());
