-- US-44: a parent prepares routines for a child: a name, a picture, a few things to do, the days
-- it comes back and the hours it shows, and the points it gives once done (US-46).
-- The most routines and things to do, and the pictures, are game values checked by the app
-- (src/config/game.ts). The database holds technical safety nets, like those of US-29, and the
-- list of pictures (a test checks it matches the game's).

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  child_id uuid not null,
  -- Trimmed, 1 to 30 characters (src/domain/routine.ts).
  name text not null check (char_length(name) between 1 and 30 and name = btrim(name)),
  icon text not null check (
    icon in (
      'moon', 'sun', 'toothbrush', 'bath', 'pajamas', 'book',
      'bag', 'plate', 'toys', 'heart', 'star', 'sport'
    )
  ),
  -- The things to do, in order: at most 20 (a safety net above the game's maximum).
  tasks text[] not null check (cardinality(tasks) between 1 and 20 and array_position(tasks, null) is null),
  -- Same caps as a gift: never 0 nor negative, at most 1,000 (US-29).
  points integer not null check (points > 0 and points <= 1000),
  -- The days it comes back, as bits: Monday is 1, Sunday 64. At least one.
  days integer not null check (days between 1 and 127),
  -- When it shows and goes, in minutes from midnight on the family's clock, the same day.
  starts_minutes integer not null check (starts_minutes between 0 and 1439),
  ends_minutes integer not null check (ends_minutes between 1 and 1439),
  check (ends_minutes > starts_minutes),
  -- The parent who prepared it, filled from the session.
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- When its things to do last changed: the ticks of a day before then are forgotten (US-45).
  tasks_changed_at timestamptz not null default now(),
  -- The child must belong to the same family. Erasing the children (reset, or the last account
  -- deleted) erases their routines too.
  foreign key (child_id, family_id) references public.children (id, family_id) on delete cascade
);

create index routines_family_id_idx on public.routines (family_id);
create index routines_child_id_idx on public.routines (child_id);

-- Each thing to do is trimmed, 1 to 40 characters (src/domain/routine.ts). A check cannot read
-- into an array: a trigger does, and caps the routines of a child, so a direct call to the API
-- cannot fill the database. It also stamps when the things to do change.
create function public.routines_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.tasks) as task
    where char_length(task) not between 1 and 40 or task <> btrim(task)
  ) then
    raise exception 'routine_task_invalid' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.tasks_changed_at := now();
    -- Two parents adding a routine at the same time go one after the other. Only a child of the
    -- caller's family is locked: another family's child is left to the foreign key, which refuses it.
    perform 1 from public.children
      where id = new.child_id and family_id = new.family_id
      for update;
    if found and (
      select count(*) from public.routines where child_id = new.child_id
    ) >= 20 then
      raise exception 'too_many_routines';
    end if;
  else
    -- Who prepared it, when, and for whom never change.
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.child_id := old.child_id;
    new.family_id := old.family_id;
    new.tasks_changed_at := case
      when new.tasks is distinct from old.tasks then now()
      else old.tasks_changed_at
    end;
  end if;
  return new;
end;
$$;

revoke execute on function public.routines_check() from public, anon, authenticated;

create trigger routines_check
  before insert or update on public.routines
  for each row execute function public.routines_check();

alter table public.routines enable row level security;

-- Explicit rights, whatever the project's default grants. Parents send only what the routine is:
-- the family, the parent and the times come from the database.
revoke all on public.routines from anon, authenticated;
grant select, delete on public.routines to authenticated;
grant insert (child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes)
  on public.routines to authenticated;
grant update (name, icon, tasks, points, days, starts_minutes, ends_minutes)
  on public.routines to authenticated;

create policy "Parents see the routines of their own family"
  on public.routines for select to authenticated
  using (family_id = public.my_family_id());

create policy "Parents prepare routines in their own family, in their own name"
  on public.routines for insert to authenticated
  with check (family_id = public.my_family_id() and created_by = auth.uid());

create policy "Parents change the routines of their own family"
  on public.routines for update to authenticated
  using (family_id = public.my_family_id())
  with check (family_id = public.my_family_id());

-- Deleting a routine moves no point: either parent may do it.
create policy "Parents delete the routines of their own family"
  on public.routines for delete to authenticated
  using (family_id = public.my_family_id());

-- Routines prepared, changed or deleted on one phone show up on the other (Realtime applies row
-- level security).
alter publication supabase_realtime add table public.routines;
