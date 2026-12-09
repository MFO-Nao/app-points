-- US-10: each child's total, summed by the database. The API returns at most 1000 rows per
-- request, so adding up every point in the app would silently undercount after a while.
-- security_invoker: the view reads point_events with the caller's rights, so row level security
-- still limits each parent to their own family.

create view public.child_points with (security_invoker = true) as
  select child_id, sum(points)::integer as total
  from public.point_events
  group by child_id;

revoke all on public.child_points from anon, authenticated;
grant select on public.child_points to authenticated;
