-- US-40: some time after each meal, a little poop appears by the creature; touching it cleans it.
-- The poop is not a row of its own: it is read from its meal's time (the delay is a game value, in
-- src/config/game.ts). Only its cleaning is kept, on the meal, so that it goes on both phones.

alter table public.meals add column cleaned_at timestamptz;

-- Cleans the poop of a meal of the caller's family, once: a second cleaning (on the other phone) is
-- refused. Returns the meal. No point moves.
create function public.clean_poop(meal uuid)
returns setof public.meals
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  my_family uuid := public.my_family_id();
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.meals where id = meal and family_id = my_family) then
    raise exception 'meal_gone';
  end if;
  return query
    update public.meals set cleaned_at = now()
      where id = meal and family_id = my_family and cleaned_at is null
      returning *;
  if not found then
    raise exception 'poop_cleaned';
  end if;
end;
$$;

revoke execute on function public.clean_poop(uuid) from public, anon;
grant execute on function public.clean_poop(uuid) to authenticated;
