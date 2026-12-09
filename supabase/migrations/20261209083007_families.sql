-- US-08: a family groups the parents who share the same children.
-- Parents never write these tables directly: create_family() and join_family() do it,
-- so the code is generated server-side and a family never exceeds two parents.

create table public.families (
  id uuid primary key default gen_random_uuid(),
  -- Same alphabet as FAMILY_CODE_ALPHABET in src/domain/family.ts (no 0/O, 1/I/L).
  code text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  created_at timestamptz not null default now()
);

create table public.family_members (
  -- One family per parent.
  user_id uuid primary key references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create index family_members_family_id_idx on public.family_members (family_id);

alter table public.families enable row level security;
alter table public.family_members enable row level security;

-- Reads only: every write goes through the functions below.
revoke insert, update, delete, truncate on public.families, public.family_members
  from anon, authenticated;
revoke all on public.families, public.family_members from anon;

-- The caller's family, read without RLS so policies can use it without recursion.
create function public.my_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select family_id from public.family_members where user_id = auth.uid();
$$;

create policy "Parents read their own family"
  on public.families for select to authenticated
  using (id = public.my_family_id());

create policy "Parents see the members of their own family"
  on public.family_members for select to authenticated
  using (family_id = public.my_family_id());

-- Creates a family with a fresh code and makes the caller its first parent.
create function public.create_family()
returns public.families
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  random_bytes bytea;
  new_code text;
  family public.families;
begin
  if caller is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if exists (select 1 from public.family_members where user_id = caller) then
    raise exception 'already_in_family';
  end if;

  loop
    -- The first 6 bytes of a v4 UUID are fully random.
    random_bytes := uuid_send(gen_random_uuid());
    new_code := '';
    for i in 0..5 loop
      new_code := new_code || substr(alphabet, 1 + get_byte(random_bytes, i) % length(alphabet), 1);
    end loop;
    begin
      insert into public.families (code) values (new_code) returning * into family;
      exit;
    exception when unique_violation then
      -- Code already taken: draw another one.
    end;
  end loop;

  insert into public.family_members (user_id, family_id) values (caller, family.id);
  return family;
end;
$$;

-- Adds the caller to the family that owns this code, up to two parents.
create function public.join_family(family_code text)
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

  -- Locks the family row so two parents joining at once cannot both take the last seat.
  select * into family
  from public.families
  where code = upper(regexp_replace(coalesce(family_code, ''), '[\s-]+', '', 'g'))
  for update;
  if not found then
    raise exception 'family_not_found';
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

revoke execute on function public.my_family_id(), public.create_family(), public.join_family(text)
  from public, anon;
grant execute on function public.my_family_id(), public.create_family(), public.join_family(text)
  to authenticated;
