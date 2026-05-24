# Architecture

## Frontend

- `app/page.tsx` renders the full application.
- `components/LifeOSApp.tsx` contains the mobile-first interface, views, modals, charts, language switching, and controls.
- `contexts/AuthProvider.tsx` manages Supabase authentication.
- `contexts/LifeDataProvider.tsx` centralizes syncing, CRUD actions, reminders, themes, import/export, social actions, and cached offline reads.

## Backend

Supabase provides the full backend:

- Auth users create profile rows automatically.
- Row-level security keeps user-owned data private.
- Public profiles power leaderboards and friend discovery.
- Server-side SQL functions guard XP, levels, streaks, and penalties.

## Core Tables

- `profiles`: user identity, theme, XP, level, discipline score, public profile settings
- `tasks`, `task_logs`: daily objectives, recurring quests, reminders, and completion history
- `habits`, `habit_logs`: recurring rituals, streak settings, completion history
- `goals`: weekly and monthly goals
- `xp_events`, `level_history`: progression timeline
- `achievements`, `user_achievements`: milestones
- `friendships`, `guilds`, `guild_members`: social layer
- `reminders`, `notification_events`, `push_subscriptions`: notification system
- `dashboard_widgets`, `templates`, `categories`: customization

## XP Balancing

- Trivial quest: 18 XP
- Standard quest: 35 XP
- Demanding quest: 60 XP
- Heroic quest: 95 XP
- Habit XP is calculated from difficulty, with capped streak bonuses.
- Weekly and monthly goals have larger rewards calculated from difficulty.
- Missed important habits and hard missed quests apply light XP penalties.

Levels use a curved formula so early progress feels rewarding while long-term growth stays meaningful:

```text
XP required for level N = round(140 * (N - 1)^1.72)
```

## Notifications

- `public/sw.js` handles PWA caching, push events, notification clicks, and local reminder messages.
- `/api/notifications/test` sends a test push to the signed-in user.
- `/api/reminders/run` sends due scheduled reminders and advances the next reminder time.
- `.github/workflows/reminders.yml` calls the reminder route every 15 minutes for free.
