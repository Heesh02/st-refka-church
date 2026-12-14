# St. Refka Church Media Center

A modern, bilingual media platform designed for St. Refka Church to manage and share sermons, liturgies, Bible studies, and church events. Built as a Progressive Web App (PWA) with React, TypeScript, Tailwind CSS, and Supabase.

## Features

- **Progressive Web App (PWA)**: Installable on mobile and desktop with offline caching for static assets and fonts (auth and API calls always bypass cache).
- **Bilingual Support (EN / AR)**: Full English and Arabic localization with RTL layout, Google Fonts (`Inter` + `Cairo`), and persisted user theme/language preferences.
- **Media Library**: Categorized YouTube video content (`Sermons`, `Liturgies`, `Bible Study`, `El Hekaya`, `Youth Meeting`, `Ma3loma`, `Kids`) with search, sorting, pagination, and deep links (`/video/:id`).
- **Church Events & Calendar Export**: Upcoming events with RFC 5545 `.ics` calendar export and admin add/edit/delete controls.
- **Community Engagement**: Likes, favorites, real-time new-video notifications, and comments (with edit/delete and admin moderation).
- **Admin Dashboard & User Management**: Analytics overview, media/event CRUD, and user role management.

## Tech Stack

- **Frontend**: React 19, TypeScript (strict), Vite 6, React Router v7
- **Styling & Animation**: Tailwind CSS v4, Framer Motion, Lucide React
- **Backend & Auth**: Supabase (Auth with PKCE + Google OAuth, Postgres + RLS, Realtime, Edge Functions)
- **Testing**: Vitest + React Testing Library

## Getting Started

### Prerequisites

- Node.js v18+
- A Supabase project

### Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Environment setup**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_SITE_URL=http://localhost:3000
   ```

3. **Run development server**
   ```bash
   npm run dev
   ```

4. **Typecheck, test, and build**
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Database Setup (Supabase)

Run the full idempotent migration script in [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) inside your Supabase SQL Editor (or via `supabase db push`). It sets up:

- `profiles`, `media_items`, `church_events`, `video_comments`, `video_likes`, `user_favorites`
- `handle_new_user()` trigger and `prevent_role_escalation()` security trigger
- Strict Row-Level Security (RLS) policies on all tables
- `load_media_with_stats` and `increment_media_views` RPCs
- Realtime publication for `media_items`

### Deploy Edge Functions

```bash
supabase functions deploy admin-users
supabase functions deploy send-video-push
```

### Push Notifications (Web Push / VAPID)

1. **Generate VAPID keys**:
   ```bash
   npm run generate:vapid
   ```
2. **Configure frontend public key** in `.env` and Vercel Environment Variables:
   ```env
   VITE_VAPID_PUBLIC_KEY=your-vapid-public-key
   ```
3. **Configure Supabase Edge Function secrets** (keep `VAPID_PRIVATE_KEY` secret):
   ```bash
   supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:admin@st-refka.church"
   ```
4. Users can enable/disable push notifications and send a test notification from **Settings** (or via the quick prompt in the notification bell dropdown). On iOS/iPadOS, install the PWA via **Share → Add to Home Screen** first.

## Production Go-Live Checklist

1. **Vercel Environment Variables**: Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL=https://your-domain.vercel.app`.
2. **Supabase Auth Redirect URLs**:
   - Site URL: `https://your-domain.vercel.app`
   - Redirect URLs:
     - `https://your-domain.vercel.app/auth/callback`
     - `https://your-domain.vercel.app/auth/confirm`
     - `https://your-domain.vercel.app/reset-password`
3. **Custom SMTP in Supabase**: Configure a custom SMTP provider (Resend, Postmark, SendGrid, etc.) under **Authentication → Email** so sign-up confirmations and password resets are not blocked by Supabase's built-in email rate limit.
4. **Google OAuth Consent Screen**: Set your Privacy Policy (`https://your-domain.vercel.app/privacy`) and Terms of Service (`https://your-domain.vercel.app/terms`) URLs in Google Cloud Console before publishing the OAuth app.
5. **Initial Admin**: Promote your first admin account once in the Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where id = 'YOUR_USER_UUID';
   ```
