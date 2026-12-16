-- US-36: a parent gives a child a mission: something to do, a time limit and the points it promises.
-- A mission never takes points away: when its time is over, it simply stops (US-38).
-- The durations offered, the most missions a child has at once and the most points are game values,
-- checked by the app (game values live only in src/config/game.ts). The database only holds
-- technical safety nets, like those of US-29.

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  child_id uuid not null,
  -- Same rule as the reason of a gift (src/domain/gift.ts): trimmed, 1 to 60 characters.
  title text not null check (char_length(title) between 1 and 60 and title = btrim(title)),
  -- Same caps as a gift: never 0 nor negative, at most 1,000 (US-29).
  points integer not null check (points > 0 and points <= 1000),
  -- How long the child has, in minutes: at most 31 days.
  duration_minutes integer not null check (duration_minutes between 1 and 44640),
  -- The parent who launched it, filled from the session.
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- Both set by the database when the mission is launched (missions_start below): a phone with a
  -- wrong clock cannot launch a mission that ends in the past, nor one that lasts longer.
  created_at timestamptz not null default now(),
  ends_at timestamptz not null,
  check (ends_at > created_at),
  -- The child must belong to the same family. Erasing the children (reset, or the last account
  -- deleted) erases their missions too.
  foreign key (child_id, family_id) references public.children (id, family_id) on delete cascade
);

create index missions_family_id_idx on public.missions (family_id);
create index missions_child_id_ends_at_idx on public.missions (child_id, ends_at);

-- Starts the mission now, whatever time the app sends, and caps the missions a child has at once,
-- so a direct call to the API cannot fill the database.
create function public.missions_start()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_at := now();
  new.ends_at := now() + make_interval(mins => new.duration_minutes);
  -- Two parents launching a mission at the same time go one after the other. Only a child of the
  -- caller's family is locked: another family's child is left to the foreign key, which refuses it.
  perform 1 from public.children
    where id = new.child_id and family_id = new.family_id
    for update;
  if not found then
    return new;
  end if;
  if (
    select count(*) from public.missions where child_id = new.child_id and ends_at > now()
  ) >= 20 then
    raise exception 'too_many_missions';
  end if;
  return new;
end;
$$;

revoke execute on function public.missions_start() from public, anon, authenticated;

create trigger missions_start
  before insert on public.missions
  for each row execute function public.missions_start();

alter table public.missions enable row level security;

-- Explicit rights, whatever the project's default grants. Parents send only the child, the title,
-- the points and the duration: the family, the parent and the times come from the database.
-- A mission is never rewritten: no right to update it.
revoke all on public.missions from anon, authenticated;
grant select, delete on public.missions to authenticated;
grant insert (child_id, title, points, duration_minutes) on public.missions to authenticated;

create policy "Parents see the missions of their own family"
  on public.missions for select to authenticated
  using (family_id = public.my_family_id());

create policy "Parents launch missions in their own family, in their own name"
  on public.missions for insert to authenticated
  with check (family_id = public.my_family_id() and created_by = auth.uid());

-- Withdrawing a mission moves no point: either parent may do it.
create policy "Parents withdraw the missions of their own family"
  on public.missions for delete to authenticated
  using (family_id = public.my_family_id());

-- Missions launched or withdrawn on one phone show up on the other (Realtime applies row level security).
alter publication supabase_realtime add table public.missions;
