-- US-37: a child finishes a mission and gets the points it promised, once.
-- The points are a line of point_events like any other: they add up, show in the history and can be
-- undone within 5 minutes by the parent whose phone was touched. Undoing them makes the mission
-- running again, or over if its time has passed: a mission is done while a point refers to it.

alter table public.point_events
  -- The mission these points rewarded. Unique: a mission never rewards twice. Set to null when the
  -- mission goes (withdrawn, closed), so the points stay.
  add column mission_id uuid unique references public.missions (id) on delete set null,
  -- Points for a mission keep the category 'mission' and the mission's title as their reason, so the
  -- history tells them apart even once the mission is gone.
  add constraint point_events_mission_needs_reason
    check (category_id <> 'mission' or reason is not null);

-- Parents never send mission_id: only complete_mission() fills it in.

-- Gives the points of a running mission of the caller's family, and returns the new line.
create function public.complete_mission(mission uuid)
returns setof public.point_events
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  found_mission public.missions;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  -- Locked, so two phones touching « Mission accomplie » at once go one after the other.
  select * into found_mission
    from public.missions
    where id = mission and family_id = public.my_family_id()
    for update;
  if not found then
    raise exception 'mission_gone';
  end if;
  if exists (select 1 from public.point_events where mission_id = mission) then
    raise exception 'mission_done';
  end if;
  if found_mission.ends_at <= now() then
    raise exception 'mission_expired';
  end if;
  return query
    insert into public.point_events
      (family_id, child_id, category_id, reason, points, given_by, mission_id)
    values (
      found_mission.family_id,
      found_mission.child_id,
      'mission',
      found_mission.title,
      found_mission.points,
      auth.uid(),
      found_mission.id
    )
    returning *;
end;
$$;

revoke execute on function public.complete_mission(uuid) from public, anon;
grant execute on function public.complete_mission(uuid) to authenticated;

-- A mission done no longer counts among those running.
create or replace function public.missions_start()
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
    select count(*) from public.missions
    where child_id = new.child_id
      and ends_at > now()
      and not exists (select 1 from public.point_events where mission_id = missions.id)
  ) >= 20 then
    raise exception 'too_many_missions';
  end if;
  return new;
end;
$$;

revoke execute on function public.missions_start() from public, anon, authenticated;
