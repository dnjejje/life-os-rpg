# Deployment Guide

This guide keeps everything on free tiers: Supabase for auth/database/sync, Netlify for the app, GitHub Actions for scheduled reminder checks, and browser Web Push for notifications.

## 1. Install Tools

Install Node.js 20 or newer from `https://nodejs.org`.

In PowerShell, check it:

```powershell
node -v
npm -v
```

## 2. Create The Supabase Backend

1. Go to `https://supabase.com`.
2. Create a free account.
3. Create a new project.
4. Open `SQL Editor`.
5. Open this local file: `supabase/migrations/001_life_os_schema.sql`.
6. Copy the full SQL into Supabase and press `Run`.
7. Open `supabase/migrations/002_language_difficulty_objectives.sql`.
8. Copy the full SQL into Supabase and press `Run` again.

Run the files in that order. The second file is also safe to run later if you already created the database before language selection and automatic difficulty XP were added.

Then get your keys:

1. Go to `Project Settings`.
2. Open `API`.
3. Copy `Project URL`.
4. Copy `anon public` key.
5. Copy `service_role` key. Keep this secret.

## 3. Configure Local Environment

In the project folder:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
REMINDER_CRON_SECRET=make-a-long-random-secret
```

## 4. Generate Free Web Push Keys

```powershell
npx web-push generate-vapid-keys
```

Put the keys into `.env.local`:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key
VAPID_SUBJECT=mailto:you@example.com
```

## 5. Run Locally

```powershell
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

Create an account in the app. If Supabase email confirmation is enabled, confirm the email before signing in.

## 6. Enable Supabase Auth URLs

In Supabase:

1. Go to `Authentication`.
2. Open `URL Configuration`.
3. Set `Site URL` to your local URL for testing:

```text
http://localhost:3000
```

After deployment, change it to your Netlify URL:

```text
https://your-site.netlify.app
```

Add both URLs to redirect URLs:

```text
http://localhost:3000
https://your-site.netlify.app
```

## 7. Deploy To Netlify For Free

Install Netlify CLI:

```powershell
npm install -g netlify-cli
netlify login
```

Create a GitHub repository and push the project:

```powershell
git init
git add .
git commit -m "Initial Life OS RPG"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/life-os-rpg.git
git push -u origin main
```

In Netlify:

1. Open `https://app.netlify.com`.
2. Choose `Add new site`.
3. Choose `Import an existing project`.
4. Pick your GitHub repository.
5. Use these build settings:

```text
Build command: npm run build
Publish directory: .next
```

Add environment variables in Netlify:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
REMINDER_CRON_SECRET
NEXT_PUBLIC_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT
```

Deploy the site.

## 8. Connect Scheduled Push Reminders

The app has an endpoint:

```text
/api/reminders/run
```

It checks due reminders and sends Web Push notifications. The included GitHub Actions workflow calls it every 15 minutes.

In GitHub:

1. Open your repository.
2. Go to `Settings`.
3. Open `Secrets and variables`.
4. Open `Actions`.
5. Add these repository secrets:

```text
APP_URL=https://your-site.netlify.app
REMINDER_CRON_SECRET=the-same-secret-from-netlify
```

The workflow file is already included at `.github/workflows/reminders.yml`.

## 9. Install As A PWA

Desktop Chrome or Edge:

1. Open your deployed app.
2. Click the install icon in the address bar.
3. Open the app from your desktop or start menu.

iPhone:

1. Open the app in Safari.
2. Tap Share.
3. Tap `Add to Home Screen`.

Android:

1. Open the app in Chrome.
2. Tap the browser menu.
3. Tap `Install app` or `Add to Home screen`.

## 10. Enable Notifications In The App

1. Sign in.
2. Open `Settings`.
3. Press `Enable this device`.
4. Create reminders such as `Cold shower` at `07:40`.
5. Press `Send test` to confirm push delivery.

Local reminders work from the installed app/browser. Scheduled push delivery uses the free GitHub Actions ping plus the deployed Netlify API route.

## 11. Useful Maintenance Commands

```powershell
npm run lint
npm run typecheck
npm run build
```

To update the deployed app:

```powershell
git add .
git commit -m "Update Life OS"
git push
```

Netlify redeploys automatically.
