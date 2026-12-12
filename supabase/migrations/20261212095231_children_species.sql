-- US-21: the egg a child chose, which hides one of the species of the game.
-- Like the color, the id comes from src/config/game.ts and is checked by the app (game values live
-- only in game.ts), so the database only requires a plain id.
-- The default is for the children who were there before the choice, and for a phone still running
-- the version of the app that does not send it.
-- No right to update it is granted: the choice is final, like the color.

alter table public.children
  add column species text not null default 'dragon'
    check (species ~ '^[a-z]+$');
