-- =============================================================
-- Clean Start: Alle Testdaten löschen
-- Ausführen im Supabase SQL-Editor vor dem Event
-- Fragen und Gesprächsfragen bleiben erhalten!
-- =============================================================

-- Paarungen löschen
delete from pairings;

-- Runden löschen
delete from rounds;

-- Speed-Dating Teilnehmer löschen
delete from participants;

-- Umfrage-Antworten löschen
delete from survey_responses;

-- Mitglieder löschen (alle müssen sich neu einloggen)
delete from members;

-- Event-State zurücksetzen
update event_state set
  stats_revealed = false,
  speeddating_open = false
where id = 1;

-- Fertig! Folgendes bleibt erhalten:
-- ✓ survey_questions (Umfragefragen)
-- ✓ conversation_prompts (Gesprächsfragen)
-- ✓ event_secrets (Passwörter)
-- ✓ event_state (zurückgesetzt)
