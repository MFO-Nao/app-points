-- US-14: the accessories a child chose to wear, shared by both parents' phones.
-- Which accessories are unlocked is derived from the total of points and never stored: this is
-- only the child's choice. The ids come from src/config/game.ts and are checked by the app (game
-- values live only in game.ts), so the database only requires a short list of plain ids.

alter table public.children
  add column accessories text[] not null default '{}'
    check (
      cardinality(accessories) <= 20
      and array_position(accessories, '') is null
      and array_position(accessories, null) is null
      and array_to_string(accessories, ',') ~ '^([a-z-]+(,[a-z-]+)*)?$'
    );

-- Parents change the outfit, and nothing else, of their own family's children.
grant update (accessories) on public.children to authenticated;

create policy "Parents dress the children of their own family"
  on public.children for update to authenticated
  using (family_id = public.my_family_id())
  with check (family_id = public.my_family_id());
