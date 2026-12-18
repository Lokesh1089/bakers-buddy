# Baker's Buddy

A mobile-first order management MVP for home bakers.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `BAKERSBUDDY_SUPABASE_URL` and `BAKERSBUDDY_SUPABASE_ANON_KEY`.
3. Run `supabase/schema.sql` in the Supabase SQL Editor to create the orders and recipes tables, access policies, and private photo bucket.
4. Run `npm install` and `npm run dev`.

The app uses Supabase Auth. Keep the photo bucket private; row-level security restricts order, recipe, and photo access to the signed-in baker.

Orders support up to two reference photos and one finished-cake photo. Recipe flavour names must be unique per baker; Duplicate Recipe starts a prefilled copy with a unique name.

Set `BAKERSBUDDY_SUPPORT_WHATSAPP_NUMBER` in Vercel (international digits with country code, no `+`) to enable the WhatsApp Support link.
