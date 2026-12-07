-- Fix: pgcrypto liegt in Supabase Cloud im Schema "extensions"
-- Ausfuehren im SQL-Editor

set search_path = public, extensions;

-- Passwoerter neu hashen
insert into event_secrets (id, event_password_hash, admin_password_hash)
values (1, crypt('abi21', gen_salt('bf')), crypt('admin21', gen_salt('bf')))
on conflict (id) do update set
  event_password_hash = excluded.event_password_hash,
  admin_password_hash = excluded.admin_password_hash;

-- join_event mit korrektem search_path
create or replace function join_event(password text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  pw_hash text;
begin
  select event_password_hash into pw_hash from event_secrets where id = 1;
  if pw_hash is null then
    return false;
  end if;
  if crypt(password, pw_hash) = pw_hash then
    insert into members (user_id) values (auth.uid()) on conflict do nothing;
    return true;
  end if;
  return false;
end;
$$;

-- become_admin mit korrektem search_path
create or replace function become_admin(password text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  pw_hash text;
begin
  if not is_member() then
    return false;
  end if;
  select admin_password_hash into pw_hash from event_secrets where id = 1;
  if pw_hash is null then
    return false;
  end if;
  if crypt(password, pw_hash) = pw_hash then
    update members set is_admin = true where user_id = auth.uid();
    return true;
  end if;
  return false;
end;
$$;
