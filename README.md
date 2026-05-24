# Life OS RPG

A modern full-stack productivity and life management application where real self-improvement feels like premium character progression.

## What Is Included

- Next.js App Router, React, TypeScript, Tailwind CSS
- Supabase Auth, PostgreSQL, row-level security, and cloud sync
- PWA manifest, service worker, install support, cached offline reads
- Daily quests with difficulty-based XP
- Habit tracker with streaks, reminders, custom schedules, and light penalties
- Weekly and monthly goals with XP rewards
- Server-guarded XP, levels, level history, achievements, and discipline score
- Statistics dashboards with charts, heatmap, XP history, and completion rates
- Profile customization, public profiles, friends, leaderboards, guilds
- Journal, morning planning, notes, templates, import/export
- Five instant themes: Premium Minimal, Luxury Dark, Solo Leveling, Discipline Mode, Dopamine Clean
- Local notifications, Web Push subscription storage, and scheduled push route

## Free Services

- App hosting: Netlify free tier
- Database/auth/sync: Supabase free tier
- Scheduled reminder trigger: GitHub Actions free minutes
- Notifications: Browser Notification API + Web Push VAPID keys

No paid APIs, OpenAI APIs, virtual currency, or hidden paid services are required.

## Quick Start

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

The app needs Supabase variables in `.env.local` before sign-in and syncing work. Full setup is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Database

Run the migration in `supabase/migrations/001_life_os_schema.sql` inside the Supabase SQL editor. It creates the tables, policies, triggers, and RPC functions used by the app.

## Verification

```powershell
npm run lint
npm run typecheck
npm run build
```
