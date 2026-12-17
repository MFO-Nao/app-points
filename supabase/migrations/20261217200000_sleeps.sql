-- US-41: the child puts their creature to bed and wakes it up, as often as they like. Whether it
-- sleeps is shared, so the other phone shows the night too. One row per child, made the first time
-- it goes to bed; no point moves.

create table public.sleeps (
  child_id uuid primary key,
  -- Filled from the caller's family, so the app never sends a family id.
  family_id uuid not null default public.my_family_id()
    references public.families (id) on delete cascade,
  asleep boolean not null,
  -- Set by the database (set_asleep below), and the parent whose phone the child used.
  changed_at timestamptz not null default now(),
  changed_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- The child must belong to the same family. Erasing the children erases their sleep too.
  foreign key (child_id, family_id) references public.children (id, family_id) on delete cascade
);

create index sleeps_family_id_idx on public.sleeps (family_id);

alter table public.sleeps enable row level security;

-- Explicit rights, whatever the project's default grants. Parents read their family's sleeps; they
-- only change them through set_asleep().
revoke all on public.sleeps from anon, authenticated;
grant select on public.sleeps to authenticated;

create policy "Parents see the sleeps of their own family"
  on public.sleeps for select to authenticated
  using (family_id = public.my_family_id());

-- Puts a child's creature of the caller's family to bed, or wakes it up. Doing it twice (both phones
-- at once) leaves it as asked. Returns the child's sleep.
create function public.set_asleep(child uuid, asleep boolean)
returns setof public.sleeps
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
  if not exists (select 1 from public.children where id = child and family_id = my_family) then
    raise exception 'child_gone';
  end if;
  return query
    insert into public.sleeps as s (child_id, family_id, asleep, changed_at, changed_by)
      values (child, my_family, coalesce(set_asleep.asleep, false), now(), auth.uid())
      on conflict (child_id) do update
        set asleep = excluded.asleep, changed_at = excluded.changed_at,
          changed_by = excluded.changed_by
      returning s.*;
end;
$$;

revoke execute on function public.set_asleep(uuid, boolean) from public, anon;
grant execute on function public.set_asleep(uuid, boolean) to authenticated;

-- Going to bed on one phone shows the night on the other (Realtime applies row level security).
alter publication supabase_realtime add table public.sleeps;
