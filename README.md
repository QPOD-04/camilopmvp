# Cadence

Cadence is an influencer marketing platform. A brand describes a product, a goal, an audience, a market, and a budget. Cadence writes a strategy the way a specialist would, recommends creators from the database, and tracks the path from shortlist approval to a first video.

The planning target is a first campaign video within 7 days of shortlist approval. That depends on creator replies and brand approvals. It is not a performance guarantee.

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). For this environment the dev server may be started on another port.

New accounts receive 100 credits. Activating a creator costs 10 credits. Credits reset every 30 days and unused credits do not roll over. Browsing does not spend credits.

Demo admin (local only):

- Email: `admin@cadence.test`
- Password: `Cadence-Admin-2026`

Change that password before any shared deployment.

## What is real in this MVP

- Email and password accounts, sessions, and password reset
- Brand onboarding from a URL, a PDF or text file, or a written description
- Campaign brief, deterministic strategy, and optional external model providers
- Fictional demo creators (labelled Demo), search, fit scores, and reasons
- Credits, immutable transactions, shortlist, and activation
- Campaign workspace with manual statuses
- Self-serve or a managed-service request
- Admin sourcing, creator CRUD, CSV import, users, and request notes

## What is mocked or deferred

- **Identity and data.** When `public.plans` exists in the connected Supabase project, signup, login, and logout use Supabase Auth, and campaigns, brands, credits, and creators are stored in Postgres under row level security. Until that schema exists, the app keeps the local file store and does not remove it. Apply `supabase/migrations/0001_init.sql` and `0002_seed_creators.sql` in the Supabase SQL editor, and turn off email confirmation for the signup test (Authentication → Sign In / Providers → Email). The publishable key cannot run SQL or confirm an email.
- **Strategy model.** `AI_PROVIDER=mock` (the default) uses the built-in planner. `openai`, `anthropic`, or `gemini` are used only when the matching API key is set. Keys stay on the server. If a provider fails, the built-in planner is used.
- **Creators.** The seed is fictional. Import real records later through admin CSV or the creator form. Do not treat demo metrics as real performance.
- **Payments, contracts, messaging, and network APIs** are not built. `payment_intents` exists only as a future table. Plans include an inactive Studio shape so a paid allowance can be added without redesigning credits.
- **Password reset email** is not sent. The reset screen shows a one-time link when email delivery is not configured.
- **Sourcing.** If fewer than six creators clear the fit bar, the campaign waits for an admin to assign creators and publish the shortlist. The customer sees a 12-hour curation state.

Copy `.env.example` to `.env.local` if you add provider keys. Do not commit secrets.

## Checks

```bash
npm run verify
npm run lint
```
