-- US-45: a child ticks the gestures of a routine, on the day it shows. A tick is a row; untick
-- deletes it. The day is the phone's own (src/domain/routine.ts): a family lives in one time zone.

-- Ticks name their routine and its family together, so they cannot point to another family's.
alter table public.routines add constraint routines_id_family_id_key unique (id, family_id);

create table public.routine_ticks (
  routine_id uuid not null,
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id(),
  -- The day on the phone that ticked.
  day date not null,
  -- Which gesture, from 0, in the routine's order.
  task_index smallint not null check (task_index between 0 and 19),
  ticked_by uuid default auth.uid() references auth.users (id) on delete set null,
  ticked_at timestamptz not null default now(),
  primary key (routine_id, day, task_index),
  -- Deleting a routine, or erasing the children, erases its ticks too.
  foreign key (routine_id, family_id) references public.routines (id, family_id) on delete cascade
);

create index routine_ticks_family_id_idx on public.routine_ticks (family_id);

-- A tick names a gesture the routine has, on a day close to the database's (a phone's day is at
-- most a day ahead or behind, whatever its time zone). Ticks of older days are no longer shown:
-- they are cleared, so the table stays small. Who ticked and when come from the database.
create function public.routine_ticks_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  if new.day not between today - 1 and today + 1 then
    raise exception 'routine_tick_day';
  end if;
  if not exists (
    select 1 from public.routines
    where id = new.routine_id and family_id = new.family_id
      and new.task_index < cardinality(tasks)
  ) then
    raise exception 'routine_tick_gone';
  end if;
  new.ticked_by := auth.uid();
  new.ticked_at := now();
  delete from public.routine_ticks
    where routine_id = new.routine_id and day < new.day - 1;
  return new;
end;
$$;

revoke execute on function public.routine_ticks_check() from public, anon, authenticated;

create trigger routine_ticks_check
  before insert on public.routine_ticks
  for each row execute function public.routine_ticks_check();

-- When the gestures of a routine change, its ticks are forgotten: they named the old gestures.
create function public.routines_forget_ticks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.routine_ticks where routine_id = new.id;
  return new;
end;
$$;

revoke execute on function public.routines_forget_ticks() from public, anon, authenticated;

create trigger routines_forget_ticks
  after update of tasks on public.routines
  for each row when (new.tasks is distinct from old.tasks)
  execute function public.routines_forget_ticks();

alter table public.routine_ticks enable row level security;

revoke all on public.routine_ticks from anon, authenticated;
grant select, delete on public.routine_ticks to authenticated;
grant insert (routine_id, day, task_index) on public.routine_ticks to authenticated;

create policy "Parents see the ticks of their own family"
  on public.routine_ticks for select to authenticated
  using (family_id = public.my_family_id());

create policy "Parents tick the routines of their own family"
  on public.routine_ticks for insert to authenticated
  with check (family_id = public.my_family_id());

create policy "Parents untick the routines of their own family"
  on public.routine_ticks for delete to authenticated
  using (family_id = public.my_family_id());

-- A tick on one phone shows on the other.
alter publication supabase_realtime add table public.routine_ticks;
