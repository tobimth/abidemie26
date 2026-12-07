# Implementierungsplan: Abi-Treffen-App (Abi 2021, 5-Jahres-Treffen)

> Dieses Dokument ist die Spezifikation für Claude Code. Alles wird in einem Rutsch gebaut.
>
> **Wichtig – Vorgehen:**
> 1. Das Repo ist ein **privates GitHub-Repo**. Es dürfen nie Secrets, Passwörter oder `.env`-Dateien committet werden (es kann später auf public gestellt werden – dann ist die gesamte Git-Historie sichtbar).
> 2. Entwicklung erfolgt **komplett lokal**: Vite-Dev-Server + **lokales Supabase über die Supabase CLI (Docker)**. Kein Cloud-Supabase-Projekt, kein GitHub-Pages-Deployment, kein Deploy-Workflow.
> 3. **Deployment ist der letzte Schritt** (Abschnitt 8.3) und wird erst umgesetzt, wenn ich es ausdrücklich sage.
> Design (Logo, Farben, Schriften) kommt später – bis dahin neutrales Styling über CSS-Variablen, damit das Design ohne Umbau ausgetauscht werden kann.

---

## 1. Ziel & Umfang

Eine kleine mobile Web-App für das Abi-Treffen Ende Dezember 2026 mit zwei Teilen:

1. **Anonyme Umfrage** – wird vorab per Link in die WhatsApp-Gruppe geschickt. Kein Name. Ergebnisse sind erst sichtbar, wenn der Admin am Abend auf „Reveal“ drückt.
2. **Speed-Dating vor Ort** – wer mitmachen will, gibt seinen vollen Namen ein und startet Speed-Dating. Der Admin startet jede Runde per Knopf; jede Person bekommt eine andere Person zugewiesen („Such Lisa Müller“), dazu eine zufällige Gesprächsfrage über die letzten 5 Jahre. Rundendauer: 15 Minuten (Countdown).

**Nicht im Umfang:** Aufräum-/Löschfunktion, Erkennungsmerkmale, Mindestanzahl für Statistiken, Lehrer-Logik, Mehrsprachigkeit (UI nur Deutsch).

**Langfristig:** Die anonymen Antworten bleiben dauerhaft in Supabase und werden beim 10-jährigen Treffen (2031) mit derselben App wiederverwendet. Jede Frage und jede Antwort trägt deshalb eine `edition` (hier `2026`).

---

## 2. Tech-Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Frontend | Vite + React + TypeScript | schnell, statisch baubar für GitHub Pages |
| Routing | `react-router-dom` mit **`HashRouter`** | GitHub Pages hat kein Server-Routing |
| Backend | Supabase (Postgres, Auth, Realtime, RPC) | kein eigener Server nötig |
| Region | Supabase-Projekt in **EU (Frankfurt)** | DSGVO |
| Charts | eigene, einfache Balken-Komponenten mit CSS | keine schwere Chart-Lib, leicht stylebar |
| Lokale Entwicklung | Supabase CLI (`supabase start`, Docker) | komplette Supabase-Umgebung lokal, inkl. Auth, Realtime, Studio |
| Hosting (letzter Schritt) | GitHub Pages via GitHub Actions | erst ganz am Ende, siehe 8.3 |
| Styling | Plain CSS mit Design-Tokens in `src/styles/tokens.css` | Design wird später eingesetzt |
| Tests | Vitest für die Matching-Logik | wichtigster Algorithmus |

Keine weiteren großen Abhängigkeiten (kein Redux, kein UI-Framework).

---

## 3. Zugang & Identität

### 3.1 Event-Passwort (Schutz vor Fremden)
- Beim ersten Öffnen meldet sich die App im Hintergrund per **Supabase Anonymous Sign-in** an (`supabase.auth.signInAnonymously()`). Die Session liegt im `localStorage` und bleibt erhalten.
- Danach erscheint ein **Passwort-Screen**. Das Passwort wird an die RPC `join_event(password)` geschickt. Stimmt es, wird die anonyme User-ID in `members` eingetragen.
- Alle Tabellen sind per RLS nur für Mitglieder (`is_member()`) lesbar. Ohne Passwort sieht man nichts – auch nicht über die API.
- Das Passwort wird nur als Hash (`pgcrypto`, `crypt()`/`gen_salt('bf')`) in einer nicht lesbaren Tabelle gespeichert. Es wird **manuell im Supabase SQL-Editor gesetzt**, nicht im Repo.

### 3.2 Umfrage – anonym
- Kein Name. Die Antwort wird **ohne User-ID** gespeichert.
- „Schon ausgefüllt“ wird nur im Browser gespeichert (`localStorage`-Key `survey_submitted_<edition>`). Ist der Key gesetzt, zeigt die Umfrage-Seite „Danke, du hast schon teilgenommen“.

### 3.3 Speed-Dating – mit Klarnamen
- Auf der Speed-Dating-Seite gibt man seinen **vollen Namen** frei ein.
- RPC `claim_participant(full_name)`:
  - normalisiert den Namen (trim, Mehrfach-Leerzeichen → eins, lowercase) → `name_normalized`
  - existiert der Name schon (gleiche `edition`): `user_id` wird auf die aktuelle anonyme User-ID umgehängt (Gerätewechsel / Re-Login)
  - sonst: neuer Eintrag
- Auf demselben Gerät bleibt man über die Session automatisch eingeloggt.
- Bewusst akzeptiert: Man könnte sich als jemand anderes ausgeben. Für den Abend unproblematisch.

### 3.4 Admin
- Route `/admin` fragt ein separates **Admin-Passwort** ab → RPC `become_admin(password)` setzt `members.is_admin = true` für die aktuelle User-ID.
- Admin-Passwort wird ebenfalls nur gehasht in `event_secrets` gespeichert.

---

## 4. Datenbank (Supabase / Postgres)

Alle Migrationen liegen unter `supabase/migrations/`, Seed-Daten in `supabase/seed.sql`.

### 4.1 Tabellen

```sql
-- Extension
create extension if not exists pgcrypto;

-- Geheimnisse (nie per API lesbar: RLS an, keine Policies)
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

-- Freigeschaltete Geräte (anonyme Auth-User)
create table members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

-- Umfragefragen (editierbar direkt in Supabase)
create table survey_questions (
  id text not null,                 -- stabile ID, z.B. 'degree' (für 2031 wiederverwenden!)
  edition int not null,
  position int not null,
  text text not null,
  type text not null check (type in ('single','multi','scale','estimate')),
  options jsonb,                    -- [{ "id": "bachelor", "label": "Bachelor" }, ...] für single/multi
  config jsonb,                     -- scale: {min,max,minLabel,maxLabel}; estimate: siehe 4.3
  required boolean not null default true,
  active boolean not null default true,
  primary key (id, edition)
);

-- Anonyme Antworten (KEINE user_id!)
create table survey_responses (
  id uuid primary key default gen_random_uuid(),
  edition int not null,
  answers jsonb not null,           -- { "degree": "bachelor", "activities": ["job_full"], "fulfilment": 4, "est_bachelor": 55 }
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

-- Runden
create table rounds (
  id uuid primary key default gen_random_uuid(),
  edition int not null,
  number int not null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  unique (edition, number)
);

-- Paarungen (2 oder 3 Personen pro Gruppe)
create table pairings (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references rounds(id) on delete cascade,
  participant_ids uuid[] not null,  -- 2 Elemente, bei ungerader Zahl einmal 3
  prompt_id int references conversation_prompts(id)
);

-- Gesprächsfragen
create table conversation_prompts (
  id serial primary key,
  text text not null,
  active boolean not null default true
);
```
(Reihenfolge in der Migration so anpassen, dass `conversation_prompts` vor `pairings` erstellt wird.)

### 4.2 Hilfsfunktionen & RPCs

Alle als `security definer`, `set search_path = public`, mit `grant execute ... to authenticated`.

| Funktion | Zweck |
|---|---|
| `is_member() returns boolean` | `exists(select 1 from members where user_id = auth.uid())` |
| `is_admin() returns boolean` | analog mit `is_admin = true` |
| `join_event(password text) returns boolean` | prüft gegen `event_password_hash`; bei Erfolg `insert into members ... on conflict do nothing` |
| `become_admin(password text) returns boolean` | prüft gegen `admin_password_hash`; setzt `is_admin = true` (setzt Mitgliedschaft voraus) |
| `submit_survey(answers jsonb) returns void` | nur für Mitglieder; validiert grob (Objekt, nur bekannte Frage-IDs der aktuellen Edition); insert in `survey_responses` mit aktueller `edition` |
| `claim_participant(full_name text) returns participants` | siehe 3.3; nur Mitglieder; Name 3–80 Zeichen |
| `set_my_status(status text) returns void` | `active`/`paused` für den eigenen Teilnehmer (über `user_id = auth.uid()`) |
| `get_stats() returns jsonb` | liefert aggregierte Statistiken (siehe 4.3), **nur wenn** `stats_revealed = true` **oder** `is_admin()`; sonst `{ "revealed": false }` |
| `get_response_count() returns int` | Anzahl Antworten der aktuellen Edition (für alle Mitglieder sichtbar – erzeugt Vorfreude) |
| `admin_set_reveal(revealed boolean)` | nur Admin |
| `admin_start_round(groups jsonb) returns uuid` | nur Admin; `groups` = `[{ "participant_ids": [...], "prompt_id": 3 }, ...]`; legt in **einer Transaktion** neue Runde (`number = max+1`, `ends_at = now() + round_duration`) und alle Pairings an |
| `admin_end_speeddating()` | nur Admin; setzt `speeddating_open = false` (Teilnehmende sehen „Danke fürs Mitmachen“) |
| `admin_set_participant_status(id uuid, status text)` | nur Admin; zum manuellen Pausieren von Leuten, die gegangen sind |

### 4.3 Statistik-Logik (`get_stats`)

Rückgabe: Liste pro aktiver Frage in `position`-Reihenfolge, plus `total_responses`.

- **single:** Anzahl + Prozent je Option (Prozent bezogen auf alle, die die Frage beantwortet haben)
- **multi:** Anzahl + Prozent je Option (Prozent bezogen auf Antwortende; Summe kann > 100 % sein)
- **scale:** Verteilung je Wert + Mittelwert
- **estimate:** Mittelwert der Schätzungen **vs.** tatsächlicher Wert. Der tatsächliche Wert wird über `config` definiert:
  ```json
  { "target": { "question_id": "degree", "option_ids": ["bachelor","master","state_exam","phd"] } }
  ```
  → tatsächlicher Anteil = Antworten mit einer dieser Optionen bei Frage `degree` / alle Antworten auf `degree`. Funktioniert für `single` und `multi` (bei multi: mindestens eine der Optionen gewählt).

Keine Mindestanzahl – auch Einzelwerte werden angezeigt.

### 4.4 Row Level Security

RLS auf **allen** Tabellen aktivieren.

| Tabelle | select | insert/update/delete |
|---|---|---|
| `event_secrets` | niemand | niemand (nur SQL-Editor) |
| `event_state` | Mitglieder | nur über Admin-RPCs |
| `members` | eigene Zeile | nur über RPCs |
| `survey_questions` | Mitglieder | nur SQL-Editor / Dashboard |
| `survey_responses` | **niemand** (nur aggregiert via `get_stats`) | nur über `submit_survey` |
| `participants` | Mitglieder (`id`, `full_name`, `status`) | nur über RPCs |
| `rounds` | Mitglieder | nur über `admin_start_round` |
| `pairings` | Mitglieder | nur über `admin_start_round` |
| `conversation_prompts` | Mitglieder | nur SQL-Editor |

### 4.5 Realtime
Realtime (Postgres Changes) aktivieren für: `rounds`, `pairings`, `participants`, `event_state`.
Clients abonnieren diese Tabellen und laden ihren Zustand bei Änderungen neu. Zusätzlich beim Fokussieren des Tabs (`visibilitychange`) neu laden, weil Handys Websockets im Standby trennen.

---

## 5. Speed-Dating-Logik

### 5.1 Ablauf für Teilnehmende
1. Passwort eingegeben → Startseite → „Speed-Dating“
2. Vollen Namen eingeben → „Speed-Dating für mich starten“ (`claim_participant`, Status `active`)
3. **Wartescreen:** „Warte auf die nächste Runde …“ + Anzahl aktiver Teilnehmender
4. **Neue Runde (Realtime):** großer Screen
   - „Runde 3“
   - „Such: **Lisa Müller**“ (bei Dreiergruppe: „Such: Lisa Müller & Jonas Becker“)
   - Gesprächsfrage der Gruppe
   - Countdown bis `ends_at` (lokal berechnet; Serverzeit-Offset beim Laden einmal bestimmen, z.B. über `select now()` per RPC)
   - Kurze Vibration (`navigator.vibrate`, falls verfügbar) beim Rundenwechsel
5. Countdown abgelaufen → „Zeit um! Gleich geht's weiter“ – bis der Admin die nächste Runde startet
6. Jederzeit Knopf **„Pause / bin weg“** ↔ **„Wieder dabei“**
7. Wer in einer Runde nicht eingeteilt wurde (kam zu spät / war pausiert): „Du bist ab der nächsten Runde dabei“

### 5.2 Matching-Algorithmus
Läuft **im Admin-Browser** als reine TypeScript-Funktion (`src/lib/matching.ts`, mit Vitest getestet). Ergebnis wird per `admin_start_round` atomar gespeichert. (Nur der Admin kann Runden anlegen, daher ist das sicher genug und viel einfacher zu testen als in PL/pgSQL.)

Eingabe: aktive Teilnehmende, alle bisherigen Pairings der Edition, aktive Gesprächsfragen.

1. Begegnungs-Zähler `meetings[a][b]` aus allen bisherigen Pairings aufbauen (Dreiergruppen zählen als drei Paare).
2. Teilnehmende zufällig mischen.
3. Greedy: Nimm die Person mit den **wenigsten noch möglichen neuen Partnern** zuerst; wähle als Partner die Person mit den wenigsten bisherigen Begegnungen mit ihr (Tie-Break zufällig).
4. Bei ungerader Zahl: die letzte Person kommt in die Gruppe, in der sie die wenigsten bisherigen Begegnungen hätte → Dreiergruppe.
5. Optional-Verbesserung: den Greedy 200-mal mit verschiedenen Shuffles laufen lassen und das Ergebnis mit der kleinsten Summe an Wiederholungen nehmen (bei ≤ 100 Leuten trivial schnell).
6. Gesprächsfrage pro Gruppe zufällig wählen; möglichst keine Frage doppelt in derselben Runde und möglichst keine, die eine Person der Gruppe schon hatte.
7. Sonderfälle: 0 oder 1 aktive Person → Fehlermeldung im Admin-UI, keine Runde.

Tests (Vitest):
- gerade/ungerade Anzahl, 2 und 3 Personen
- jede aktive Person ist genau einmal eingeteilt
- solange neue Kombinationen möglich sind, gibt es keine Wiederholungen (z.B. 10 Personen × 9 Runden = Round-Robin ohne Wiederholung ist nicht garantiert per Greedy, aber Wiederholungen sollen minimal sein → Test: über 5 Runden mit 20 Personen 0 Wiederholungen)

---

## 6. Frontend

### 6.1 Routen (HashRouter)

| Route | Inhalt | Zugriff |
|---|---|---|
| `#/` | Passwort-Screen, danach Startseite mit zwei Karten: „Umfrage“ und „Speed-Dating“, plus Link „Ergebnisse“ | alle (Gate) |
| `#/umfrage` | Umfrage, eine Frage pro Screen, Fortschrittsbalken, Zurück/Weiter, Absenden | Mitglieder |
| `#/umfrage/danke` | Danke + „Ergebnisse gibt's am Abend des Treffens“ + aktuelle Teilnehmerzahl | Mitglieder |
| `#/ergebnisse` | vor Reveal: „Kommt am Abend 👀“ + Anzahl Antworten; nach Reveal: alle Statistiken | Mitglieder |
| `#/speeddating` | Namenseingabe → Warte-/Match-Screen (siehe 5.1) | Mitglieder |
| `#/admin` | Admin-Passwort → Dashboard | Mitglieder + Admin-PW |
| `#/beamer` | Vollbild-Ansicht für Beamer: Statistiken als Slideshow (Pfeiltasten / Auto-Weiter) und Speed-Dating-Countdown | Admin |

Gate: Eine Komponente `RequireMember` prüft beim Start `is_member()`; falls false → Passwort-Screen. `RequireAdmin` analog.

### 6.2 Admin-Dashboard
- Anzahl Umfrage-Antworten (live)
- Toggle **„Statistiken revealen“**
- Speed-Dating:
  - Liste aller Teilnehmenden mit Status (aktiv/pausiert), Admin kann umschalten
  - Anzahl aktiv
  - aktuelle Runde + Countdown
  - Knopf **„Nächste Runde starten“** (mit Bestätigung, wenn die aktuelle Runde noch läuft)
  - Vorschau der Paarungen vor dem Starten (optional, „Neu würfeln“-Knopf)
  - Knopf „Speed-Dating beenden“
- Link zur Beamer-Ansicht

### 6.3 Beamer-Ansicht
- Modus 1 – **Statistik-Reveal:** eine Frage pro Folie, große Balken, Animation beim Einblenden; bei Schätzfragen „Ihr habt geschätzt: 42 % – Tatsächlich: 61 %“
- Modus 2 – **Speed-Dating:** Rundennummer + großer Countdown + Anzahl aktiver Teilnehmender
- Umschalten per Taste / Knopf

### 6.4 Umfrage-Komponenten
- `SingleChoice`, `MultiChoice`, `ScaleQuestion` (1–5 Buttons mit Labels an den Enden), `EstimateSlider` (0–100 %, Wert groß angezeigt)
- Fragen werden aus `survey_questions` geladen (aktive, aktuelle Edition, sortiert nach `position`) – nichts hart codiert.
- Antworten werden bis zum Absenden im `localStorage` zwischengespeichert (falls jemand die Seite schließt).

### 6.5 Projektstruktur

```
/
├─ .github/workflows/deploy.yml        # ERST im letzten Schritt (8.3) anlegen
├─ supabase/
│  ├─ config.toml                      # von `supabase init`; anonyme Logins aktiviert
│  ├─ migrations/0001_init.sql        # Tabellen, RLS, Funktionen, Realtime
│  └─ seed.sql                         # Fragen + Gesprächsfragen
├─ scripts/
│  └─ set-passwords.sql                # Vorlage, NICHT mit echten Passwörtern committen
├─ src/
│  ├─ main.tsx, App.tsx                # HashRouter, Routen
│  ├─ lib/
│  │  ├─ supabase.ts                   # Client aus env
│  │  ├─ auth.ts                       # anonymer Login, joinEvent, isMember, becomeAdmin
│  │  ├─ api.ts                        # typisierte RPC-Wrapper
│  │  ├─ realtime.ts                   # Hooks: useEventState, useCurrentRound, useMyPairing
│  │  ├─ matching.ts (+ matching.test.ts)
│  │  └─ time.ts                       # Server-Zeit-Offset, Countdown
│  ├─ types.ts                         # Question, Answers, Stats, Participant, Round, Pairing
│  ├─ components/                      # Gate, Card, Button, ProgressBar, Bar, Countdown, Fragetypen
│  ├─ pages/                           # Home, Survey, SurveyDone, Results, SpeedDating, Admin, Beamer, PasswordGate
│  └─ styles/
│     ├─ tokens.css                    # Farben, Fonts, Radien, Abstände als CSS-Variablen
│     └─ global.css
├─ index.html
├─ vite.config.ts                      # base: '/<repo-name>/'
└─ README.md                           # Setup-Anleitung (siehe 8)
```

### 6.6 UX-Anforderungen
- Mobile-first (Ziel: 375 px Breite), große Touch-Flächen, funktioniert auch auf älteren iPhones/Androids
- Alle Texte auf Deutsch, locker formuliert (duzen)
- Ladezustände und verständliche Fehlermeldungen („Falsches Passwort“, „Keine Verbindung – versuch's nochmal“)
- Kein Login-Zwang für die Startseite nach dem Passwort – man soll in < 10 Sekunden in der Umfrage sein

---

## 7. Seed-Daten

### 7.1 Umfragefragen (`edition = 2026`)

| pos | id | Frage | Typ | Optionen / Config |
|---|---|---|---|---|
| 1 | `degree` | Was ist dein höchster Abschluss bisher? | single | Abi · Ausbildung · Bachelor · Master · Staatsexamen · Promotion |
| 2 | `activities` | Was machst du gerade? | multi | Studium · Ausbildung · Job (Vollzeit) · Job (Teilzeit/Nebenjob) · Selbstständig/gegründet · Elternzeit · Orientierung/Pause |
| 3 | `switched` | Hast du Studium oder Ausbildung schon mal gewechselt oder abgebrochen? | single | Ja · Nein |
| 4 | `location` | Wo wohnst du gerade? | single | Kaarst & Umgebung · Woanders in NRW · Anderes Bundesland · Ausland |
| 5 | `living` | Wie wohnst du? | single | Bei den Eltern · WG · Allein · Mit Partner:in |
| 6 | `abroad` | Warst du seit dem Abi mal länger als 3 Monate im Ausland? | single | Ja · Nein |
| 7 | `relationship` | Beziehungsstatus? | single | Single · In einer Beziehung · Verlobt · Verheiratet |
| 8 | `kids` | Hast du Kinder? | single | Ja · Nein |
| 9 | `pet` | Hast du ein Haustier? | single | Ja · Nein |
| 10 | `contacts` | Mit wie vielen aus der Stufe hast du noch regelmäßig Kontakt? | single | 0 · 1–3 · 4–10 · Mehr als 10 |
| 11 | `fulfilment` | Wie nah bist du an dem, was du dir mit 18 vorgestellt hast? | scale | 1–5, „Ganz woanders“ … „Genau da“ |
| 12 | `est_bachelor` | Schätzfrage: Wie viel % der Stufe haben schon mindestens einen Bachelor? | estimate | target: `degree` ∈ {bachelor, master, state_exam, phd} |
| 13 | `est_fulltime` | Schätzfrage: Wie viel % arbeiten schon Vollzeit? | estimate | target: `activities` ∋ job_full |

Option-IDs in snake_case (`abi`, `apprenticeship`, `bachelor`, `master`, `state_exam`, `phd`, `study`, `job_full`, `job_part`, `self_employed`, `parental_leave`, `orientation`, …).

### 7.2 Gesprächsfragen (Fokus: letzte 5 Jahre)
Mindestens 25 Stück seeden, z.B.:
- Was war dein bestes Jahr seit dem Abi – und warum?
- Welche Entscheidung der letzten 5 Jahre würdest du sofort wieder treffen?
- Was hättest du mit 18 nie geglaubt, dass du heute machst?
- Welcher Ort, an dem du seit dem Abi warst, hat dich am meisten überrascht?
- Was hast du in den letzten 5 Jahren gelernt, das man dir in der Schule nie beigebracht hat?
- Wer aus der Stufe hat dich in den letzten Jahren am meisten überrascht?
- Was war dein größter Plan-B-Moment?
- Welche Gewohnheit von früher hast du komplett abgelegt?
- Wo siehst du dich beim 10-jährigen Treffen?
- Was war der beste Job oder Nebenjob, den du seit dem Abi hattest?
- Welches Erlebnis der letzten 5 Jahre erzählst du am häufigsten?
- Was vermisst du an der Schulzeit – ehrlich?
- Corona-Abi: Was hat dir damals am meisten gefehlt?
- Was war der mutigste Schritt, den du seit dem Abi gemacht hast?
- Welche Stadt fühlt sich gerade wie Zuhause an?
- (… Claude Code ergänzt auf ≥ 25 im gleichen Stil)

---

## 8. Setup & Deployment

### 8.1 Lokale Entwicklung (Phase 1 – jetzt)
Voraussetzungen: Node 20+, Docker, Supabase CLI.

1. `supabase init` → in `supabase/config.toml` unter `[auth]` setzen: `enable_anonymous_sign_ins = true`
2. `supabase start` → startet Postgres, Auth, Realtime und Studio lokal; gibt lokale API-URL und `anon` Key aus
3. `supabase db reset` → spielt `migrations/` und `seed.sql` ein (jederzeit wiederholbar, setzt alles zurück)
4. Lokale Test-Passwörter setzen: `seed.sql` darf für **lokal** feste Dev-Passwörter setzen (z.B. Event `abi21`, Admin `admin21`) – diese gelten nur lokal und werden in Produktion überschrieben
5. `.env.local` (in `.gitignore`) mit `VITE_SUPABASE_URL=http://127.0.0.1:54321` und dem lokalen `VITE_SUPABASE_ANON_KEY`; `.env.example` committen
6. `npm run dev` → App auf `http://localhost:5173`
7. Zum Testen mit dem Handy im WLAN: `npm run dev -- --host` und `VITE_SUPABASE_URL` auf die LAN-IP des Rechners setzen
8. `scripts/simulate.ts` läuft gegen die lokale Instanz

Die README dokumentiert genau diese Schritte.

### 8.2 Repo
- Privates GitHub-Repo; regelmäßig committen und pushen ist okay – es wird nichts deployed, solange kein Workflow existiert.
- `.gitignore`: `node_modules`, `dist`, `.env*` (außer `.env.example`), `supabase/.temp`, `supabase/.branches`
- Keine echten Passwörter, keine Cloud-Keys im Repo.

### 8.3 Deployment (LETZTER Schritt – erst auf ausdrückliche Anweisung)

**Supabase Cloud:**
1. Projekt in Region **Frankfurt (eu-central-1)** anlegen
2. Authentication → **Anonymous Sign-ins aktivieren**
3. `supabase link --project-ref <ref>` und `supabase db push` (Migrationen); `seed.sql`-Inhalte für Fragen und Gesprächsfragen im SQL-Editor ausführen – **ohne** die lokalen Dev-Passwörter
4. Echte Passwörter im SQL-Editor setzen (Vorlage aus `scripts/set-passwords.sql`):
   ```sql
   insert into event_secrets (id, event_password_hash, admin_password_hash)
   values (1, crypt('EVENT-PASSWORT', gen_salt('bf')), crypt('ADMIN-PASSWORT', gen_salt('bf')))
   on conflict (id) do update set event_password_hash = excluded.event_password_hash,
                                  admin_password_hash = excluded.admin_password_hash;
   insert into event_state (id) values (1) on conflict do nothing;
   ```
5. Project URL und `anon` Key notieren

**GitHub Pages:**
- Voraussetzung: Repo ist entweder **public** oder der Account hat **GitHub Pro** (über das GitHub Student Developer Pack kostenlos). Die Seite selbst ist in beiden Fällen öffentlich erreichbar – der Schutz kommt vom Event-Passwort.
- Repo-Secrets/Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Workflow `.github/workflows/deploy.yml`: on push to `main` (+ `workflow_dispatch`) → `npm ci` → `npm test` → `npm run build` → `actions/upload-pages-artifact` → `actions/deploy-pages`
- In den Repo-Settings: Pages → Source: GitHub Actions
- `vite.config.ts`: `base` auf `/<repo-name>/` setzen (oder `/`, falls eigene Domain); lokal bleibt `base` `/` (über `mode` unterscheiden)

---

## 9. Abnahmekriterien

**Zugang**
- [ ] Ohne Event-Passwort ist keine Seite außer dem Passwort-Screen nutzbar, und direkte API-Abfragen liefern keine Daten.
- [ ] Nach einmaliger Passworteingabe bleibt das Gerät freigeschaltet (auch nach Neuladen).

**Umfrage**
- [ ] Fragen kommen aus der Datenbank; eine in Supabase deaktivierte Frage verschwindet aus der Umfrage.
- [ ] In `survey_responses` steht keine User-ID oder andere Identifikation.
- [ ] Nach dem Absenden kann man im selben Browser nicht erneut teilnehmen.
- [ ] Vor dem Reveal liefert `get_stats` für Nicht-Admins keine Ergebnisse.

**Statistik**
- [ ] Nach Reveal sehen alle die Ergebnisse auf `#/ergebnisse` und der Admin auf `#/beamer`.
- [ ] Schätzfragen zeigen Mittelwert der Schätzung vs. tatsächlichen Wert korrekt.

**Speed-Dating**
- [ ] Namensanmeldung funktioniert, gleicher Name auf neuem Gerät übernimmt den bestehenden Eintrag.
- [ ] Rundenstart durch Admin erscheint auf allen Handys innerhalb von ~2 Sekunden ohne Neuladen.
- [ ] Jede aktive Person ist genau einer Gruppe zugeordnet; bei ungerader Zahl gibt es genau eine Dreiergruppe.
- [ ] Pausierte Personen werden nicht eingeteilt.
- [ ] Wiederholungen sind minimal (Vitest-Tests grün).
- [ ] Countdown ist auf allen Geräten synchron (± 2 s).

**Allgemein**
- [ ] Läuft auf iOS Safari und Android Chrome, Portrait-Modus.
- [ ] Alles läuft lokal mit `supabase start` + `npm run dev`; `supabase db reset` setzt einen sauberen Zustand her.
- [ ] Kein Secret, kein Passwort und keine `.env` in der Git-Historie.
- [ ] (Erst nach Schritt 8.3) Deployment per Push auf `main` funktioniert.

### Lasttest-Skript (optional, aber empfohlen)
`scripts/simulate.ts`: erzeugt 40 anonyme Sessions, tritt dem Event bei, füllt zufällig die Umfrage aus und meldet 30 Leute fürs Speed-Dating an – damit lässt sich der Abend vorher durchspielen. Läuft gegen das lokale Supabase; danach mit `supabase db reset` zurücksetzen.

---

## 10. Design

Look: angelehnt an das Abi-Motto **„Abidemie 21“** – Stempel-Optik, schwarz als Hauptfarbe, Rot und Weiß als Akzente, ein bisschen frech/handschriftlich (wie das „save the date!“ auf der Einladung).

### 10.1 Logo-Dateien
Claude Code legt den Ordner **`public/logo/`** an (mit einer kurzen `README.md` darin). Ich lege dort selbst ab:

| Datei | Verwendung |
|---|---|
| `logo-abidemie-26.png` | Hauptlogo (Einstein + Stempel „ABIDEMIE 21“, 21 durchgestrichen, „26“ drübergeschrieben), Hintergrund schwarz, ca. 908×479 px |
| `icon-512.png`, `icon-192.png` | runde App-Icons (Einsteins Kopf + „26“), für `manifest.webmanifest` |
| `apple-touch-icon.png` | 180×180, iOS-Homescreen |
| `favicon-32.png` | Favicon |

Bis die Dateien da sind: `<Logo />`-Komponente zeigt einen Text-Fallback („ABIDEMIE 2̶1̶ 26“ in Stencil-Schrift). Die Komponente lädt `${import.meta.env.BASE_URL}logo/logo-abidemie-26.png` und fällt bei Fehler auf den Text zurück.

Einsatz: großes Logo auf Passwort-Screen und Startseite, kleines Logo im Header, groß auf der Beamer-Startfolie. Favicon/Apple-Touch-Icon in `index.html` einbinden, einfaches `manifest.webmanifest` (name, icons, `background_color`/`theme_color` = `#0A0A0B`, `display: standalone`), damit man die App auf den Homescreen legen kann.

### 10.2 Design-Tokens (`src/styles/tokens.css`)

```css
:root {
  /* Farben */
  --color-bg:          #0A0A0B;  /* Hauptfarbe: fast-schwarz */
  --color-surface:     #161618;  /* Karten */
  --color-surface-2:   #222226;  /* Inputs, inaktive Buttons */
  --color-border:      #2E2E33;
  --color-text:        #FFFFFF;
  --color-text-muted:  #A6A6AD;
  --color-red:         #E3262B;  /* Akzent Rot (Einladung) – Buttons, Balken, Highlights */
  --color-red-stamp:   #C9313D;  /* Stempel-Rot (Logo) – Badges, Stempel-Elemente */
  --color-red-dark:    #9E1C22;  /* Hover/Pressed */
  --color-paper:       #ECE9E2;  /* Papier-Weiß (Kalenderblatt) – „Zettel“-Karten, z.B. Match-Karte */
  --color-success:     #FFFFFF;  /* bewusst kein Grün – Bestätigungen in Weiß/Rot */

  /* Schriften (über @fontsource installieren, keine externen CDNs) */
  --font-display: 'Stardos Stencil', 'Impact', sans-serif;      /* Überschriften, Zahlen, Stempel-Look */
  --font-hand:    'Permanent Marker', 'Comic Sans MS', cursive; /* Akzente: „26“, „Such:“, kleine Kommentare */
  --font-body:    'Inter', system-ui, sans-serif;               /* Fließtext, Buttons, Formulare */

  /* Formen */
  --radius-card:   14px;
  --radius-button: 999px;
  --shadow-card:   0 8px 24px rgba(0,0,0,.5);
  --space: 8px;
}
```

Pakete: `@fontsource/stardos-stencil`, `@fontsource/permanent-marker`, `@fontsource/inter`.

### 10.3 Stilregeln
- **Hintergrund immer schwarz**, Text weiß. Rot sparsam als Akzent: primäre Buttons, Fortschrittsbalken, Statistik-Balken, Countdown in den letzten 60 Sekunden.
- **Überschriften** in Stardos Stencil, Großbuchstaben, leicht gesperrt (`letter-spacing: .04em`).
- **Stempel-Element:** wiederverwendbare Komponente `<Stamp>` – weißer Kasten mit rotem Rand (3px) und roter Stencil-Schrift, leicht gedreht (`rotate(-3deg)`). Einsatz: „UMFRAGE ABGESCHICKT“, „RUNDE 3“, „REVEAL“.
- **Handschrift-Akzente** in Permanent Marker, weiß oder rot, leicht gedreht – z.B. „Such:“ über dem Namen auf der Match-Karte, „wir freuen uns!“-artige Mini-Kommentare. Sparsam einsetzen (max. 1 pro Screen).
- **Match-Karte (Speed-Dating):** Papier-Weiß (`--color-paper`) wie das Kalenderblatt der Einladung, mit fünf roten Punkten oben; Name groß in Stencil-Schwarz, Gesprächsfrage darunter in Inter.
- **Durchgestrichen-Motiv** als wiederkehrender Gag: z.B. auf der Ergebnis-Seite „2̶0̶2̶1̶ 2026“, Schätzfragen „geschätzt: ~~42 %~~ tatsächlich: 61 %“.
- **Statistik-Balken:** rot auf `--color-surface-2`, Prozentzahl in Stencil-Schrift weiß; Animation beim Einblenden (Breite von 0 auf Wert, 600 ms ease-out).
- **Buttons:** primär rot mit weißer Schrift, sekundär weißer Rand auf schwarz; min. 48px hoch.
- Kontraste: Weiß auf Schwarz und Weiß auf Rot (`#E3262B`) – rote Schrift auf Schwarz nur für große Texte (≥ 24px).
- App-Name als Konstante in `src/config.ts`: `ABIDEMIE 26`.
