-- US-29: the database refuses abnormal use, so a stranger can neither guess a family code nor fill
-- the database. These limits are technical safety nets, not game values (game values live only in
-- src/config/game.ts; a test checks MAX_POINTS_PER_GIFT stays below the cap on points).

-- 1. Failed attempts to join a family, counted per account by the database.
create table public.family_join_failures (
  id bigint generated always as identity primary key,
  -- An account that is deleted takes its attempts with it.
  user_id uuid not null references auth.users (id) on delete cascade,
  failed_at timestamptz not null default now()
);

create index family_join_failures_user_id_failed_at_idx
  on public.family_join_failures (user_id, failed_at);

-- Parents never read nor write it: only join_family() does.
alter table public.family_join_failures enable row level security;
revoke all on public.family_join_failures from anon, authenticated;

-- Same contract as before, with two changes:
-- - after 10 wrong codes within an hour, the account is refused until the hour is over
--   (too_many_attempts), whatever code it sends;
-- - an unknown code returns no family instead of raising: raising would roll back the failure
--   just counted. The app reads its family back after the call and finds none.
create or replace function public.join_family(family_code text)
returns public.families
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  current_family uuid;
  family public.families;
begin
  if caller is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  -- Calls of the same account go one after the other, until the end of their transaction: without
  -- this lock, a script sending many calls at once would see the same count in each, and get more
  -- than 10 tries. (PGlite has a single connection, so the tests cannot show it.)
  perform pg_advisory_xact_lock(hashtextextended('join_family:' || caller::text, 0));

  if (
    select count(*) from public.family_join_failures
    where user_id = caller and failed_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'too_many_attempts';
  end if;

  -- Locks the family row so two parents joining at once cannot both take the last seat.
  select * into family
  from public.families
  where code = upper(regexp_replace(coalesce(family_code, ''), '[\s-]+', '', 'g'))
  for update;
  if not found then
    -- Attempts older than a day are no longer needed by anyone.
    delete from public.family_join_failures where failed_at < now() - interval '1 day';
    insert into public.family_join_failures (user_id) values (caller);
    return null;
  end if;

  select family_id into current_family from public.family_members where user_id = caller;
  if current_family = family.id then
    return family;
  end if;
  if current_family is not null then
    raise exception 'already_in_family';
  end if;
  if (select count(*) from public.family_members where family_id = family.id) >= 2 then
    raise exception 'family_full';
  end if;

  insert into public.family_members (user_id, family_id) values (caller, family.id);
  return family;
end;
$$;

-- 2. At most 20 children per family.
create function public.children_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Two parents adding a child at the same time go one after the other.
  perform 1 from public.families where id = new.family_id for update;
  if (select count(*) from public.children where family_id = new.family_id) >= 20 then
    raise exception 'too_many_children';
  end if;
  return new;
end;
$$;

revoke execute on function public.children_limit() from public, anon, authenticated;

create trigger children_limit
  before insert on public.children
  for each row execute function public.children_limit();

-- 3. A gift is worth at most 1,000 points, so a direct call to the API cannot overflow a total.
alter table public.point_events
  add constraint point_events_points_cap check (points <= 1000);
