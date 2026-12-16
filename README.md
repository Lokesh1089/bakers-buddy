# Baker's Buddy

A mobile-first order management MVP for home bakers.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `supabase/schema.sql` in the Supabase SQL Editor to create the orders table, access policies, and private photo bucket.
4. Run `npm install` and `npm run dev`.

The app uses Supabase Auth. Keep the photo bucket private; row-level security restricts order and photo access to the signed-in baker.
