-- =============================================================
-- Abidemie 26 – Vollstaendige Datenbank-Migration
-- Ausfuehren im Supabase SQL-Editor
-- =============================================================

-- Extension
create extension if not exists pgcrypto with schema extensions;

-- ===================== TABELLEN ==============================

-- Geheimnisse (nie per API lesbar)
create table event_secrets (
  id int primary key default 1 check (id = 1),
  event_password_hash text not null,
  admin_password_hash text not null
);

-- Globaler Event-Zustand (eine Zeile)
create table event_state (
  id int primary key default 1 check (id = 1),
  edition int not null default 2026,
  stats_revealed boolean not null default false,
  round_duration_minutes int not null default 15,
  speeddating_open boolean not null default true
);

-- Freigeschaltete Geraete (anonyme Auth-User)
create table members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

-- Umfragefragen
create table survey_questions (
  id text not null,
  edition int not null,
  position int not null,
  text text not null,
  type text not null check (type in ('single','multi','scale','estimate')),
  options jsonb,
  config jsonb,
  required boolean not null default true,
  active boolean not null default true,
  primary key (id, edition)
);

-- Anonyme Antworten (KEINE user_id!)
create table survey_responses (
  id uuid primary key default gen_random_uuid(),
  edition int not null,
  answers jsonb not null,
  created_at timestamptz not null default now()
);

-- Speed-Dating-Teilnehmende
create table participants (
  id uuid primary key default gen_random_uuid(),
  edition int not null,
  user_id uuid references auth.users(id),
  full_name text not null,
  name_normalized text not null,
  status text not null default 'active' check (status in ('active','paused')),
  created_at timestamptz not null default now(),
  unique (edition, name_normalized)
);

-- Gespraechsfragen (VOR pairings, wegen FK)
create table conversation_prompts (
  id serial primary key,
  text text not null,
  active boolean not null default true
);

-- Runden
create table rounds (
  id uuid primary key default gen_random_uuid(),
  edition int not null,
  number int not null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  unique (edition, number)
);

-- Paarungen
create table pairings (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references rounds(id) on delete cascade,
  participant_ids uuid[] not null,
  prompt_id int references conversation_prompts(id)
);

-- ===================== ROW LEVEL SECURITY ====================

alter table event_secrets enable row level security;
alter table event_state enable row level security;
alter table members enable row level security;
alter table survey_questions enable row level security;
alter table survey_responses enable row level security;
alter table participants enable row level security;
alter table conversation_prompts enable row level security;
alter table rounds enable row level security;
alter table pairings enable row level security;

-- ===================== HILFSFUNKTIONEN =======================

create or replace function is_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists(select 1 from members where user_id = auth.uid());
$$;
grant execute on function is_member() to authenticated;

create or replace function is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists(select 1 from members where user_id = auth.uid() and is_admin = true);
$$;
grant execute on function is_admin() to authenticated;

-- ===================== RPCs ==================================

-- join_event: Passwort pruefen, Mitglied werden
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
grant execute on function join_event(text) to authenticated;

-- become_admin: Admin-Passwort pruefen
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
grant execute on function become_admin(text) to authenticated;

-- submit_survey: Anonyme Antworten speichern
create or replace function submit_survey(answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_edition int;
begin
  if not is_member() then
    raise exception 'Nicht berechtigt';
  end if;
  select edition into current_edition from event_state where id = 1;
  if current_edition is null then
    raise exception 'Event nicht konfiguriert';
  end if;
  insert into survey_responses (edition, answers) values (current_edition, answers);
end;
$$;
grant execute on function submit_survey(jsonb) to authenticated;

-- claim_participant: Speed-Dating anmelden
create or replace function claim_participant(full_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  current_edition int;
  result participants%rowtype;
begin
  if not is_member() then
    raise exception 'Nicht berechtigt';
  end if;
  if length(trim(full_name)) < 3 or length(trim(full_name)) > 80 then
    raise exception 'Name muss 3-80 Zeichen lang sein';
  end if;
  select edition into current_edition from event_state where id = 1;
  normalized := lower(trim(regexp_replace(full_name, '\s+', ' ', 'g')));

  -- Existiert schon? -> user_id umhaengen
  update participants
    set user_id = auth.uid()
    where edition = current_edition and name_normalized = normalized
    returning * into result;

  if result.id is not null then
    return to_jsonb(result);
  end if;

  -- Neu anlegen
  insert into participants (edition, user_id, full_name, name_normalized)
    values (current_edition, auth.uid(), trim(full_name), normalized)
    returning * into result;

  return to_jsonb(result);
end;
$$;
grant execute on function claim_participant(text) to authenticated;

-- set_my_status: Eigenen Status aendern
create or replace function set_my_status(status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_edition int;
begin
  if status not in ('active', 'paused') then
    raise exception 'Ungueltiger Status';
  end if;
  select edition into current_edition from event_state where id = 1;
  update participants
    set status = set_my_status.status
    where edition = current_edition and user_id = auth.uid();
end;
$$;
grant execute on function set_my_status(text) to authenticated;

-- get_stats: Aggregierte Statistiken
create or replace function get_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  current_edition int;
  revealed boolean;
  result jsonb;
  q record;
  q_stats jsonb;
  questions_arr jsonb := '[]'::jsonb;
  total int;
  resp record;
  opt record;
  cnt int;
  answer_count int;
  val_text text;
  sum_val numeric;
  dist jsonb;
  est_sum numeric;
  est_count int;
  actual_num numeric;
  actual_denom numeric;
  target_qid text;
  target_opts jsonb;
begin
  select edition, stats_revealed into current_edition, revealed from event_state where id = 1;

  if not revealed and not is_admin() then
    return jsonb_build_object('revealed', false);
  end if;

  select count(*) into total from survey_responses where edition = current_edition;

  for q in
    select * from survey_questions
    where edition = current_edition and active = true
    order by position
  loop
    q_stats := jsonb_build_object(
      'question_id', q.id,
      'question_text', q.text,
      'type', q.type,
      'options', q.options,
      'config', q.config
    );

    if q.type = 'single' then
      declare
        counts_obj jsonb := '{}'::jsonb;
        pcts_obj jsonb := '{}'::jsonb;
        answered int := 0;
      begin
        select count(*) into answered
          from survey_responses
          where edition = current_edition and answers ? q.id;

        if q.options is not null then
          for opt in select * from jsonb_array_elements(q.options) as o loop
            select count(*) into cnt
              from survey_responses
              where edition = current_edition
                and answers ->> q.id = opt.o ->> 'id';
            counts_obj := counts_obj || jsonb_build_object(opt.o ->> 'id', cnt);
            if answered > 0 then
              pcts_obj := pcts_obj || jsonb_build_object(opt.o ->> 'id', round(cnt * 100.0 / answered, 1));
            else
              pcts_obj := pcts_obj || jsonb_build_object(opt.o ->> 'id', 0);
            end if;
          end loop;
        end if;

        q_stats := q_stats || jsonb_build_object('counts', counts_obj, 'percentages', pcts_obj);
      end;

    elsif q.type = 'multi' then
      declare
        counts_obj jsonb := '{}'::jsonb;
        pcts_obj jsonb := '{}'::jsonb;
        answered int := 0;
      begin
        select count(*) into answered
          from survey_responses
          where edition = current_edition and answers ? q.id;

        if q.options is not null then
          for opt in select * from jsonb_array_elements(q.options) as o loop
            select count(*) into cnt
              from survey_responses
              where edition = current_edition
                and answers -> q.id @> to_jsonb(opt.o ->> 'id');
            counts_obj := counts_obj || jsonb_build_object(opt.o ->> 'id', cnt);
            if answered > 0 then
              pcts_obj := pcts_obj || jsonb_build_object(opt.o ->> 'id', round(cnt * 100.0 / answered, 1));
            else
              pcts_obj := pcts_obj || jsonb_build_object(opt.o ->> 'id', 0);
            end if;
          end loop;
        end if;

        q_stats := q_stats || jsonb_build_object('counts', counts_obj, 'percentages', pcts_obj);
      end;

    elsif q.type = 'scale' then
      declare
        dist_obj jsonb := '{}'::jsonb;
        total_val numeric := 0;
        total_cnt int := 0;
        scale_min int;
        scale_max int;
        i int;
      begin
        scale_min := (q.config ->> 'min')::int;
        scale_max := (q.config ->> 'max')::int;
        for i in scale_min..scale_max loop
          select count(*) into cnt
            from survey_responses
            where edition = current_edition
              and (answers ->> q.id)::int = i;
          dist_obj := dist_obj || jsonb_build_object(i::text, cnt);
          total_val := total_val + (i * cnt);
          total_cnt := total_cnt + cnt;
        end loop;
        q_stats := q_stats || jsonb_build_object(
          'distribution', dist_obj,
          'mean', case when total_cnt > 0 then round(total_val / total_cnt, 1) else null end
        );
      end;

    elsif q.type = 'estimate' then
      -- Mittelwert der Schaetzungen
      select coalesce(sum((answers ->> q.id)::numeric), 0),
             count(*)
        into est_sum, est_count
        from survey_responses
        where edition = current_edition and answers ? q.id;

      -- Tatsaechlicher Wert berechnen
      target_qid := q.config -> 'target' ->> 'question_id';
      target_opts := q.config -> 'target' -> 'option_ids';

      declare
        target_q_type text;
      begin
        select type into target_q_type from survey_questions where id = target_qid and edition = current_edition;

        if target_q_type = 'single' then
          select count(*) into actual_num
            from survey_responses r,
                 jsonb_array_elements_text(target_opts) as tid
            where r.edition = current_edition
              and r.answers ->> target_qid = tid
            ;
          -- Deduplizieren: ein Response kann nur eine single-Antwort haben
          select count(distinct r.id) into actual_num
            from survey_responses r
            where r.edition = current_edition
              and r.answers ->> target_qid in (select jsonb_array_elements_text(target_opts));
        elsif target_q_type = 'multi' then
          select count(distinct r.id) into actual_num
            from survey_responses r,
                 jsonb_array_elements_text(target_opts) as tid
            where r.edition = current_edition
              and r.answers -> target_qid @> to_jsonb(tid);
        else
          actual_num := 0;
        end if;

        select count(*) into actual_denom
          from survey_responses where edition = current_edition and answers ? target_qid;
      end;

      q_stats := q_stats || jsonb_build_object(
        'estimated_mean', case when est_count > 0 then round(est_sum / est_count, 1) else null end,
        'actual_value', case when actual_denom > 0 then round(actual_num * 100.0 / actual_denom, 1) else null end
      );
    end if;

    questions_arr := questions_arr || jsonb_build_array(q_stats);
  end loop;

  return jsonb_build_object(
    'revealed', revealed,
    'total_responses', total,
    'questions', questions_arr
  );
end;
$$;
grant execute on function get_stats() to authenticated;

-- get_response_count
create or replace function get_response_count()
returns int
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::int from survey_responses
  where edition = (select edition from event_state where id = 1);
$$;
grant execute on function get_response_count() to authenticated;

-- get_server_time
create or replace function get_server_time()
returns timestamptz
language sql
security definer
set search_path = public
stable
as $$
  select now();
$$;
grant execute on function get_server_time() to authenticated;

-- admin_set_reveal
create or replace function admin_set_reveal(revealed boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Nicht berechtigt';
  end if;
  update event_state set stats_revealed = revealed where id = 1;
end;
$$;
grant execute on function admin_set_reveal(boolean) to authenticated;

-- admin_start_round
create or replace function admin_start_round(groups jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_edition int;
  duration int;
  new_round_id uuid;
  next_number int;
  grp jsonb;
begin
  if not is_admin() then
    raise exception 'Nicht berechtigt';
  end if;

  select edition, round_duration_minutes into current_edition, duration from event_state where id = 1;

  select coalesce(max(number), 0) + 1 into next_number
    from rounds where edition = current_edition;

  new_round_id := gen_random_uuid();

  insert into rounds (id, edition, number, ends_at)
    values (new_round_id, current_edition, next_number, now() + (duration || ' minutes')::interval);

  for grp in select * from jsonb_array_elements(groups) loop
    insert into pairings (round_id, participant_ids, prompt_id)
      values (
        new_round_id,
        array(select jsonb_array_elements_text(grp -> 'participant_ids'))::uuid[],
        (grp ->> 'prompt_id')::int
      );
  end loop;

  return new_round_id;
end;
$$;
grant execute on function admin_start_round(jsonb) to authenticated;

-- admin_end_speeddating
create or replace function admin_end_speeddating()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Nicht berechtigt';
  end if;
  update event_state set speeddating_open = false where id = 1;
end;
$$;
grant execute on function admin_end_speeddating() to authenticated;

-- admin_set_participant_status
create or replace function admin_set_participant_status(participant_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Nicht berechtigt';
  end if;
  if new_status not in ('active', 'paused') then
    raise exception 'Ungueltiger Status';
  end if;
  update participants set status = new_status where id = participant_id;
end;
$$;
grant execute on function admin_set_participant_status(uuid, text) to authenticated;

-- ===================== RLS POLICIES ==========================

-- event_secrets: NIEMAND liest direkt (nur RPCs als security definer)
-- (keine Policies = niemand hat Zugriff)

-- event_state: Mitglieder lesen
create policy "members_read_event_state" on event_state
  for select to authenticated using (is_member());

-- members: eigene Zeile lesen
create policy "members_read_own" on members
  for select to authenticated using (user_id = auth.uid());

-- survey_questions: Mitglieder lesen
create policy "members_read_questions" on survey_questions
  for select to authenticated using (is_member());

-- survey_responses: NIEMAND liest direkt (nur via get_stats)
-- (keine Policies)

-- participants: Mitglieder lesen (id, full_name, status)
create policy "members_read_participants" on participants
  for select to authenticated using (is_member());

-- rounds: Mitglieder lesen
create policy "members_read_rounds" on rounds
  for select to authenticated using (is_member());

-- pairings: Mitglieder lesen
create policy "members_read_pairings" on pairings
  for select to authenticated using (is_member());

-- conversation_prompts: Mitglieder lesen
create policy "members_read_prompts" on conversation_prompts
  for select to authenticated using (is_member());

-- ===================== REALTIME ==============================

alter publication supabase_realtime add table rounds;
alter publication supabase_realtime add table pairings;
alter publication supabase_realtime add table participants;
alter publication supabase_realtime add table event_state;

-- ===================== INITIAL DATA ==========================

insert into event_state (id) values (1) on conflict do nothing;
