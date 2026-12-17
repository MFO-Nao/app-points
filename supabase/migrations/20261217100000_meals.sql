-- US-39: the child feeds their creature. A meal never gives nor takes points: it only lets the
-- creature eat, then stay full for a while. How long is a game value (src/config/game.ts), sent by
-- the app; the database only keeps it within technical bounds and refuses a second meal meanwhile,
-- so two phones feeding at once count once.

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  child_id uuid not null,
  -- Set by the database (feed below): a phone with a wrong clock cannot feed in the past.
  eaten_at timestamptz not null default now(),
  -- The parent whose phone the child used, filled from the session.
  fed_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- The child must belong to the same family. Erasing the children (reset, or the last account
  -- deleted) erases their meals too.
  foreign key (child_id, family_id) references public.children (id, family_id) on delete cascade
);

create index meals_family_id_idx on public.meals (family_id);
create index meals_child_id_eaten_at_idx on public.meals (child_id, eaten_at);

alter table public.meals enable row level security;

-- Explicit rights, whatever the project's default grants. Parents read their family's meals; a
-- meal is only added through feed(), and never rewritten nor deleted by them.
revoke all on public.meals from anon, authenticated;
grant select on public.meals to authenticated;

create policy "Parents see the meals of their own family"
  on public.meals for select to authenticated
  using (family_id = public.my_family_id());

-- Feeds a child's creature of the caller's family, unless it is still full: it ate less than
-- `full_minutes` ago (the game's value, kept between a minute and a day). Returns the meal.
create function public.feed(child uuid, full_minutes integer)
returns setof public.meals
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  my_family uuid := public.my_family_id();
  -- Kept between a minute and a day, whatever the app sends.
  full_for interval := make_interval(mins => least(greatest(coalesce(full_minutes, 1), 1), 1440));
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  -- Two phones feeding at the same time go one after the other, so only one meal is kept.
  perform 1 from public.children where id = child and family_id = my_family for update;
  if not found then
    raise exception 'child_gone';
  end if;
  if exists (
    select 1 from public.meals
    where child_id = child and eaten_at > now() - full_for
  ) then
    raise exception 'still_full';
  end if;
  return query
    insert into public.meals (family_id, child_id, eaten_at, fed_by)
      values (my_family, child, now(), auth.uid())
      returning *;
end;
$$;

revoke execute on function public.feed(uuid, integer) from public, anon;
grant execute on function public.feed(uuid, integer) to authenticated;

-- A meal on one phone shows up on the other (Realtime applies row level security).
alter publication supabase_realtime add table public.meals;
