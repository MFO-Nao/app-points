-- US-38: a mission whose time has passed stops by itself: no point is given or taken away. It stays
-- until a parent closes it (delete, as for withdrawing) or relaunches it: the same title, points and
-- duration, starting now. Whether a mission is over is read from its end, never from a scheduled job.

-- Starts an expired mission of the caller's family again, and returns it.
create function public.relaunch_mission(mission uuid)
returns setof public.missions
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
  -- Still running: the other phone relaunched it first, or its time is not over.
  if found_mission.ends_at > now() then
    raise exception 'mission_running';
  end if;
  -- Same safety net as a new mission (missions_start): the child's missions running at once.
  perform 1 from public.children where id = found_mission.child_id for update;
  if (
    select count(*) from public.missions
    where child_id = found_mission.child_id
      and ends_at > now()
      and not exists (select 1 from public.point_events where mission_id = missions.id)
  ) >= 20 then
    raise exception 'too_many_missions';
  end if;
  return query
    update public.missions
      set created_at = now(),
        ends_at = now() + make_interval(mins => found_mission.duration_minutes),
        created_by = auth.uid()
      where id = mission
      returning *;
end;
$$;

revoke execute on function public.relaunch_mission(uuid) from public, anon;
grant execute on function public.relaunch_mission(uuid) to authenticated;
