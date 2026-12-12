-- US-22: parents choose how many points they give, and write why.
-- Points given before keep their category and have no reason. New ones have a reason and the
-- category 'free', filled by the database: a phone still running the version of the app with
-- categories keeps reading them, and keeps giving points by category.
-- The most points a gift can be worth is a game value, checked by the app (game values live only in
-- src/config/game.ts).

alter table public.point_events
  -- Same rule as src/domain/gift.ts: trimmed, 1 to 60 characters.
  add column reason text
    check (char_length(reason) between 1 and 60 and reason = btrim(reason)),
  alter column category_id set default 'free',
  add constraint point_events_free_needs_reason
    check (category_id <> 'free' or reason is not null);

-- No right to update it is granted: like the points, the reason is never rewritten.
grant insert (reason) on public.point_events to authenticated;
