-- US-46: the last gesture ticked finishes the routine, and its points are given with it, once per
-- routine and per day. The points are a line of point_events like any other: they add up, show in
-- the history (« Routine : routine du soir ») and can be undone within 5 minutes by the parent
-- whose phone was touched; undoing them unticks the last gesture, so the routine can be finished
-- again. A routine is finished, on a day, while all its gestures are ticked.

alter table public.point_events
  -- The routine these points rewarded, and the phone's day it was finished. Set to null when the
  -- routine goes (deleted, erased), so the points stay.
  add column routine_id uuid references public.routines (id) on delete set null,
  add column routine_day date,
  -- Points for a routine keep the category 'routine' and the routine's name as their reason, so
  -- the history tells them apart even once the routine is gone.
  add constraint point_events_routine_needs_reason
    check (category_id <> 'routine' or reason is not null),
  -- Never twice the points of a routine on the same day, even from both phones at once.
  add constraint point_events_routine_once unique (routine_id, routine_day);

-- Parents never send routine_id nor routine_day: only tick_routine() fills them in.

-- Ticks a gesture of a routine of the caller's family, on the phone's day. When it is the last
-- one, the routine is finished: its points are given, and the new line is returned. A gesture
-- already ticked, or a routine whose points were already given that day, gives nothing.
create function public.tick_routine(routine uuid, day date, task integer)
returns setof public.point_events
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  found_routine public.routines;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  -- Locked, so two phones ticking the last two gestures at once go one after the other: the second
  -- sees the routine finished.
  select * into found_routine
    from public.routines
    where id = routine and family_id = public.my_family_id()
    for update;
  if not found then
    raise exception 'routine_tick_gone';
  end if;
  -- routine_ticks_check() checks the day and the gesture.
  insert into public.routine_ticks (routine_id, family_id, day, task_index)
    values (routine, found_routine.family_id, tick_routine.day, task)
    on conflict on constraint routine_ticks_pkey do nothing;
  if (
    select count(*) from public.routine_ticks t
    where t.routine_id = routine and t.day = tick_routine.day
      and t.task_index < cardinality(found_routine.tasks)
  ) < cardinality(found_routine.tasks) then
    return;
  end if;
  if exists (
    select 1 from public.point_events
    where routine_id = routine and routine_day = tick_routine.day
  ) then
    return;
  end if;
  return query
    insert into public.point_events
      (family_id, child_id, category_id, reason, points, given_by, routine_id, routine_day)
    values (
      found_routine.family_id,
      found_routine.child_id,
      'routine',
      found_routine.name,
      found_routine.points,
      auth.uid(),
      found_routine.id,
      tick_routine.day
    )
    returning *;
end;
$$;

revoke execute on function public.tick_routine(uuid, date, integer) from public, anon;
grant execute on function public.tick_routine(uuid, date, integer) to authenticated;

-- Ticking goes through tick_routine() only, so the last gesture never comes without its points.
drop policy "Parents tick the routines of their own family" on public.routine_ticks;
revoke insert on public.routine_ticks from authenticated;

-- A routine finished stays finished: its gestures are no longer unticked by hand. The database
-- still clears them itself (old days, gestures changed, points undone, routine deleted).
create function public.routine_ticks_keep_finished()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() = 1 and exists (
    select 1 from public.point_events
    where routine_id = old.routine_id and routine_day = old.day
  ) then
    raise exception 'routine_done';
  end if;
  return old;
end;
$$;

revoke execute on function public.routine_ticks_keep_finished() from public, anon, authenticated;

create trigger routine_ticks_keep_finished
  before delete on public.routine_ticks
  for each row execute function public.routine_ticks_keep_finished();

-- Points of a routine undone: its last gesture ticked is unticked, so it can be finished again.
create function public.point_events_untick_routine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.routine_ticks
    where (routine_id, day, task_index) = (
      select routine_id, day, task_index from public.routine_ticks
      where routine_id = old.routine_id and day = old.routine_day
      order by ticked_at desc, task_index desc
      limit 1
    );
  return old;
end;
$$;

revoke execute on function public.point_events_untick_routine() from public, anon, authenticated;

create trigger point_events_untick_routine
  after delete on public.point_events
  for each row when (old.routine_id is not null)
  execute function public.point_events_untick_routine();
