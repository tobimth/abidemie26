-- =============================================================
-- Passwoerter setzen (Produktion)
-- NICHT mit echten Passwoertern committen!
-- Im Supabase SQL-Editor ausfuehren und DEIN-EVENT-PASSWORT
-- sowie DEIN-ADMIN-PASSWORT ersetzen.
-- =============================================================

insert into event_secrets (id, event_password_hash, admin_password_hash)
values (
  1,
  crypt('DEIN-EVENT-PASSWORT', gen_salt('bf')),
  crypt('DEIN-ADMIN-PASSWORT', gen_salt('bf'))
)
on conflict (id) do update set
  event_password_hash = excluded.event_password_hash,
  admin_password_hash = excluded.admin_password_hash;
