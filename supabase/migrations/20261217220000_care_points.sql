-- US-43: feeding a creature and cleaning one of its poops each give the child a point (the game's
-- value, kept between 0 and 10 here). The point is a line of point_events written in the same call
-- as the meal or the cleaning: a meal refused (still full) or a poop already cleaned gives nothing,
-- even when both phones touch at once. These points are never undone: the meal or the poop would
-- not come back.

-- The care that gave the points: 'meal' for a meal, 'poop' for a poop cleaned.
-- Old versions of the app send no care_points: they give no point (0) until they are updated.
drop function public.feed(uuid, integer);

create function public.feed(child uuid, full_minutes integer, care_points integer default 0)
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
  -- Kept between 0 and 10, whatever the app sends.
  reward integer := least(greatest(coalesce(care_points, 0), 0), 10);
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
  if reward > 0 then
    insert into public.point_events (family_id, child_id, category_id, points, given_by)
      values (my_family, child, 'meal', reward, auth.uid());
  end if;
  return query
    insert into public.meals (family_id, child_id, eaten_at, fed_by)
      values (my_family, child, now(), auth.uid())
      returning *;
end;
$$;

revoke execute on function public.feed(uuid, integer, integer) from public, anon;
grant execute on function public.feed(uuid, integer, integer) to authenticated;

drop function public.clean_poop(uuid);

create function public.clean_poop(meal uuid, care_points integer default 0)
returns setof public.meals
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  my_family uuid := public.my_family_id();
  -- Kept between 0 and 10, whatever the app sends.
  reward integer := least(greatest(coalesce(care_points, 0), 0), 10);
  cleaned public.meals;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.meals where id = meal and family_id = my_family) then
    raise exception 'meal_gone';
  end if;
  update public.meals set cleaned_at = now()
    where id = meal and family_id = my_family and cleaned_at is null
    returning * into cleaned;
  if not found then
    raise exception 'poop_cleaned';
  end if;
  if reward > 0 then
    insert into public.point_events (family_id, child_id, category_id, points, given_by)
      values (my_family, cleaned.child_id, 'poop', reward, auth.uid());
  end if;
  return next cleaned;
end;
$$;

revoke execute on function public.clean_poop(uuid, integer) from public, anon;
grant execute on function public.clean_poop(uuid, integer) to authenticated;

-- Points given by a care are never undone, unlike a gift made by mistake.
drop policy "Parents undo their own points within 5 minutes" on public.point_events;

create policy "Parents undo their own points within 5 minutes"
  on public.point_events for delete to authenticated
  using (
    family_id = public.my_family_id()
    and given_by = auth.uid()
    and given_at > now() - interval '5 minutes'
    and category_id not in ('meal', 'poop')
  );
