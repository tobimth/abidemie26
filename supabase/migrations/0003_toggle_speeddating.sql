-- Ersetzt admin_end_speeddating durch admin_set_speeddating (Toggle)
-- Ausführen im SQL-Editor

drop function if exists admin_end_speeddating();

create or replace function admin_set_speeddating(is_open boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Nicht berechtigt';
  end if;
  update event_state set speeddating_open = is_open where id = 1;

  -- Beim Schließen: alle Teilnehmer und Runden der aktuellen Edition löschen
  if not is_open then
    delete from pairings where round_id in (
      select id from rounds where edition = (select edition from event_state where id = 1)
    );
    delete from rounds where edition = (select edition from event_state where id = 1);
    delete from participants where edition = (select edition from event_state where id = 1);
  end if;
end;
$$;
grant execute on function admin_set_speeddating(boolean) to authenticated;
