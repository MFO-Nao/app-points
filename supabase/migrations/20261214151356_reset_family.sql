-- US-24: a parent starts the game over. Every child of the family goes, with their points and outfits.
-- The account, the family, its code and its parents stay.
-- It is the only way to delete children: parents get no right to delete on the table, so a child can
-- never be deleted alone, as a punishment.
-- Calling it again is harmless: an answer lost on the way can be asked for again.

create function public.reset_family()
returns void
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
  if my_family is null then
    raise exception 'no_family';
  end if;
  -- Their points go with them (on delete cascade).
  delete from public.children where family_id = my_family;
end;
$$;

revoke execute on function public.reset_family() from public, anon;
grant execute on function public.reset_family() to authenticated;
