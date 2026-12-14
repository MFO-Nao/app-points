-- US-25: a parent deletes their own account, at once and for good.
-- Deleting the auth.users row takes the e-mail address, the sessions and the membership with it
-- (on delete cascade). The points this parent gave stay with the children, without a giver
-- (on delete set null). The last parent to leave takes the family away: its children, points and code.
-- Calling it again is harmless: an answer lost on the way can be asked for again.

create function public.delete_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_family uuid := public.my_family_id();
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  -- Same lock as join_family: two parents leaving at the same time go one after the other, so the
  -- second one sees that nobody is left.
  perform 1 from public.families where id = my_family for update;
  -- The sign-in log holds the e-mail address too, and no cascade reaches it. It is empty when the
  -- project does not write it to the database.
  delete from auth.audit_log_entries where payload ->> 'actor_id' = me::text;
  delete from auth.users where id = me;
  delete from public.families f
  where f.id = my_family
    and not exists (select 1 from public.family_members m where m.family_id = f.id);
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
