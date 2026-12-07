-- =============================================================
-- Seed-Daten: Umfragefragen + Gesprächsfragen
-- Ausführen im Supabase SQL-Editor NACH der Migration
-- =============================================================

-- ===================== UMFRAGEFRAGEN =========================

insert into survey_questions (id, edition, position, text, type, options, config) values
('degree', 2026, 1,
 'Was ist dein höchster Abschluss bisher?', 'single',
 '[{"id":"abi","label":"Abi"},{"id":"apprenticeship","label":"Ausbildung"},{"id":"bachelor","label":"Bachelor"},{"id":"master","label":"Master"},{"id":"state_exam","label":"Staatsexamen"},{"id":"phd","label":"Promotion"}]',
 null),

('activities', 2026, 2,
 'Was machst du gerade?', 'multi',
 '[{"id":"study","label":"Studium"},{"id":"apprenticeship","label":"Ausbildung"},{"id":"job_full","label":"Job (Vollzeit)"},{"id":"job_part","label":"Job (Teilzeit/Nebenjob)"},{"id":"self_employed","label":"Selbstständig/gegründet"},{"id":"parental_leave","label":"Elternzeit"},{"id":"orientation","label":"Orientierung/Pause"}]',
 null),

('switched', 2026, 3,
 'Hast du Studium oder Ausbildung schon mal gewechselt oder abgebrochen?', 'single',
 '[{"id":"yes","label":"Ja"},{"id":"no","label":"Nein"}]',
 null),

('location', 2026, 4,
 'Wo wohnst du gerade?', 'single',
 '[{"id":"kaarst","label":"Kaarst & Umgebung"},{"id":"nrw","label":"Woanders in NRW"},{"id":"other_state","label":"Anderes Bundesland"},{"id":"abroad","label":"Ausland"}]',
 null),

('living', 2026, 5,
 'Wie wohnst du?', 'single',
 '[{"id":"parents","label":"Bei den Eltern"},{"id":"wg","label":"WG"},{"id":"alone","label":"Allein"},{"id":"partner","label":"Mit Partner:in"}]',
 null),

('abroad', 2026, 6,
 'Warst du seit dem Abi mal länger als 3 Monate im Ausland?', 'single',
 '[{"id":"yes","label":"Ja"},{"id":"no","label":"Nein"}]',
 null),

('relationship', 2026, 7,
 'Beziehungsstatus?', 'single',
 '[{"id":"single","label":"Single"},{"id":"relationship","label":"In einer Beziehung"},{"id":"engaged","label":"Verlobt"},{"id":"married","label":"Verheiratet"}]',
 null),

('kids', 2026, 8,
 'Hast du Kinder?', 'single',
 '[{"id":"yes","label":"Ja"},{"id":"no","label":"Nein"}]',
 null),

('pet', 2026, 9,
 'Hast du ein Haustier?', 'single',
 '[{"id":"yes","label":"Ja"},{"id":"no","label":"Nein"}]',
 null),

('contacts', 2026, 10,
 'Mit wie vielen aus der Stufe hast du noch regelmäßig Kontakt?', 'single',
 '[{"id":"zero","label":"0"},{"id":"one_three","label":"1–3"},{"id":"four_ten","label":"4–10"},{"id":"more_ten","label":"Mehr als 10"}]',
 null),

('fulfilment', 2026, 11,
 'Wie nah bist du an dem, was du dir mit 18 vorgestellt hast?', 'scale',
 null,
 '{"min":1,"max":5,"minLabel":"Ganz woanders","maxLabel":"Genau da"}'),

('est_bachelor', 2026, 12,
 'Schätzfrage: Wie viel % der Stufe haben schon mindestens einen Bachelor?', 'estimate',
 null,
 '{"target":{"question_id":"degree","option_ids":["bachelor","master","state_exam","phd"]}}'),

('est_fulltime', 2026, 13,
 'Schätzfrage: Wie viel % arbeiten schon Vollzeit?', 'estimate',
 null,
 '{"target":{"question_id":"activities","option_ids":["job_full"]}}');

-- ===================== GESPRÄCHSFRAGEN =======================

insert into conversation_prompts (text) values
('Was war dein bestes Jahr seit dem Abi – und warum?'),
('Welche Entscheidung der letzten 5 Jahre würdest du sofort wieder treffen?'),
('Was hättest du mit 18 nie geglaubt, dass du heute machst?'),
('Welcher Ort, an dem du seit dem Abi warst, hat dich am meisten überrascht?'),
('Was hast du in den letzten 5 Jahren gelernt, das man dir in der Schule nie beigebracht hat?'),
('Wer aus der Stufe hat dich in den letzten Jahren am meisten überrascht?'),
('Was war dein größter Plan-B-Moment?'),
('Welche Gewohnheit von früher hast du komplett abgelegt?'),
('Wo siehst du dich beim 10-jährigen Treffen?'),
('Was war der beste Job oder Nebenjob, den du seit dem Abi hattest?'),
('Welches Erlebnis der letzten 5 Jahre erzählst du am häufigsten?'),
('Was vermisst du an der Schulzeit – ehrlich?'),
('Corona-Abi: Was hat dir damals am meisten gefehlt?'),
('Was war der mutigste Schritt, den du seit dem Abi gemacht hast?'),
('Welche Stadt fühlt sich gerade wie Zuhause an?'),
('Was würdest du deinem 18-jährigen Ich raten?'),
('Was ist die beste Sache, die du dir seit dem Abi gegönnt hast?'),
('Welchen Song verbindest du am meisten mit der Schulzeit?'),
('Was hat sich an deinem Freundeskreis seit dem Abi am meisten verändert?'),
('Wenn du nochmal studieren/eine Ausbildung machen könntest – was würdest du wählen?'),
('Was war die überraschendste Wendung in deinem Leben seit 2021?'),
('Welche Fähigkeit hast du dir in den letzten 5 Jahren selbst beigebracht?'),
('Was ist dein guilty pleasure, das du früher nie zugegeben hättest?'),
('Welches Reiseziel steht noch ganz oben auf deiner Liste?'),
('Wie hat sich dein Verhältnis zu deinen Eltern seit dem Abi verändert?'),
('Was war der schönste Zufall der letzten 5 Jahre?'),
('Hast du ein Hobby angefangen, das dich früher überrascht hätte?'),
('Was bedeutet für dich Erfolg – und hat sich das seit dem Abi verändert?'),
('Welchen Rat von früher hast du erst jetzt wirklich verstanden?'),
('Was machst du in 5 Jahren beim 10-jährigen Treffen anders?');

-- ===================== DEV-PASSWÖRTER (NUR LOKAL!) ===========
-- Diese Zeilen sind nur für die lokale Entwicklung.
-- In Produktion: eigene Passwörter im SQL-Editor setzen!

insert into event_secrets (id, event_password_hash, admin_password_hash)
values (1, crypt('abi21', gen_salt('bf')), crypt('admin21', gen_salt('bf')))
on conflict (id) do update set
  event_password_hash = excluded.event_password_hash,
  admin_password_hash = excluded.admin_password_hash;
