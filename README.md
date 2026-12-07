# ABIDEMIE 26 – Abi-Treffen-App

Web-App fuer das 5-Jahres-Treffen (Abi 2021). Anonyme Umfrage + Speed-Dating.

## Setup

### Voraussetzungen
- Node.js 20+
- Ein [Supabase](https://supabase.com)-Projekt (kostenloser Free-Tier reicht)

### 1. Repo klonen & Dependencies installieren

```bash
npm install
```

### 2. Supabase einrichten

1. Erstelle ein Projekt auf [supabase.com](https://supabase.com) (Region: Frankfurt)
2. Aktiviere unter **Authentication > Settings** die Option **"Allow anonymous sign-ins"**
3. Fuehre im **SQL-Editor** nacheinander aus:
   - `supabase/migrations/0001_init.sql` (Tabellen, RLS, Funktionen)
   - `supabase/seed.sql` (Fragen, Gespraechsfragen, Dev-Passwoerter)
4. Kopiere **Project URL** und **anon Key** aus **Settings > API**

### 3. Environment

```bash
cp .env.example .env.local
```

Trage in `.env.local` deine Supabase-URL und den Anon-Key ein.

### 4. App starten

```bash
npm run dev
```

App laeuft auf http://localhost:5173

**Dev-Passwoerter** (aus seed.sql):
- Event-Passwort: `abi21`
- Admin-Passwort: `admin21`

### 5. Handy-Test im WLAN

```bash
npm run dev -- --host
```

In `.env.local` die `VITE_SUPABASE_URL` bleibt auf die Supabase-Cloud-URL.

### 6. Lasttest (optional)

```bash
npx tsx scripts/simulate.ts
```

Erzeugt 40 Testuser mit Umfrageantworten und 30 Speed-Dating-Teilnehmende.

## Routen

| Route | Beschreibung |
|---|---|
| `#/` | Startseite (nach Passwort) |
| `#/umfrage` | Umfrage ausfuellen |
| `#/ergebnisse` | Statistiken (nach Reveal) |
| `#/speeddating` | Speed-Dating |
| `#/admin` | Admin-Dashboard |
| `#/beamer` | Beamer-Ansicht |

## Produktion

Siehe `scripts/set-passwords.sql` fuer das Setzen echter Passwoerter.
Deployment-Anleitung folgt separat.
