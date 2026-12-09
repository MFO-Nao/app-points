-- US-12: a point given by mistake can be undone within 5 minutes, by the parent who gave it.
-- It is the only way points ever go down. The 5 minutes are UNDO_WINDOW_MINUTES of
-- src/config/game.ts (a test checks they match); the time of the point is set by the database,
-- so a phone with a wrong clock cannot stretch the window.

grant delete on public.point_events to authenticated;

create policy "Parents undo their own points within 5 minutes"
  on public.point_events for delete to authenticated
  using (
    family_id = public.my_family_id()
    and given_by = auth.uid()
    and given_at > now() - interval '5 minutes'
  );
