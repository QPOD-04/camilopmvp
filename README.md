# Camilot

Camilot is your AI-powered influencer marketing team. Tell it what you want to achieve and it handles the rest: a brand describes a product, a goal, an audience, a market, and a budget, and Camilot writes a strategy the way a specialist would, recommends creators from the database, and tracks the path from shortlist approval to a first video.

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

- **Identity and data.** Signup, login, logout, and Google sign-in use Supabase Auth. Campaigns and creators are stored in Postgres when the schema is present. Demo admin: `admin@cadence.test` / `Cadence-Admin-2026`. Google sign-in needs a Google OAuth client ID and secret in the Supabase Auth provider settings.
- **Strategy model.** `AI_PROVIDER=mock` (the default) uses the built-in planner. `openai`, `anthropic`, or `gemini` are used only when the matching API key is set. Keys stay on the server. If a provider fails, the built-in planner is used.
- **Creators.** The seed is fictional. Import real records later through admin CSV or the creator form. Do not treat demo metrics as real performance.
- **Payments, contracts, messaging, and network APIs** are not built. `payment_intents` exists only as a future table. Plans include an inactive Studio shape so a paid allowance can be added without redesigning credits.
- **Password reset email** is not sent. The reset screen shows a one-time link when email delivery is not configured.
- **Sourcing.** If fewer than six creators clear the fit bar, the campaign waits for an admin to assign creators and publish the shortlist. The customer sees a 12-hour curation state.

Copy `.env.example` to `.env.local` if you add provider keys. Do not commit secrets.

## Supabase configuration

`lib/supabase/env.ts` is the single place the project URL and publishable key are resolved, and it carries the connected project's values as a fallback so a fresh deployment works with no variables set. Neither value is a secret: Supabase inlines both into every browser bundle, and row-level security rather than secrecy protects the data. The service role key is a real secret and is only ever read from the environment.

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to point at a different project; a valid value always wins over the fallback. Reveal both in the Supabase dashboard before copying them. The dashboard renders them as dots, so copying without revealing produces a string of bullet characters that has the right length and no usable content. Values like that, and a URL missing its `https://` scheme, are reported in the console and ignored in favour of the fallback.

Because `NEXT_PUBLIC_*` values are inlined at build time, changing them on a host such as Vercel needs a redeploy, not a restart.

Auth redirects are built from the current origin, so any host the app runs on must appear in the Supabase Auth URL configuration allow list, including the `/reset-password` path used by password recovery.

## Design system

Every colour, radius, and shadow in the product resolves to a token declared in `app/globals.css`. Build UI from those tokens rather than literal Tailwind colours so a palette change stays a one-file edit.

- **Neutrals** are navy-tinted (hue 272), not grey: `background`, `surface`, `surface-sunken`, `card`, `foreground`, `muted-foreground`, `subtle`, `border`, `border-strong`, `input`.
- **Brand** is `ink` (the navy that carries primary buttons and dark panels), `coral` (the sparing accent), and `cobalt` (the logo blue, also the focus ring). Each accent has a `-soft` background and an `-ink` text pair.
- **Status** colours follow the same triple: `success`, `warning`, `destructive`, `info`, each with `-soft` and `-ink`.
- **Type** is Instrument Sans for body, Outfit for headings and metrics (`font-display`), and Geist Mono for eyebrow labels and tabular figures. The `.eyebrow`, `.metric`, and `.num` component classes cover those cases.
- **Form controls** share the `.field` class so raw `<input>`, `<textarea>`, and `<select>` elements match the `Input`/`Textarea` primitives exactly.

`components/ui` holds the generic primitives (button, input, textarea, select, checkbox, badge, card, dialog, dropdown, table, tabs). `components/camilot/bits.tsx` holds the product-level primitives: `PageHeader`, `Section`, `Panel`, `Metric`/`MetricRail`, `DataList`, `ShareBar`, `Meter`, `Disclosure`, `Field`, `Chips`, `SegmentedControl`, `Notice`, `EmptyState`, `Skeleton`, and `Spinner`. Prefer `Section` and `MetricRail` over wrapping each block in its own card.

Brand assets live in `public/brand` and, for the favicon and app icons, at the `app/icon.png`, `app/apple-icon.png`, and `app/favicon.ico` file conventions. Render the lockup through `components/camilot/logo.tsx` rather than an `<Image>` of your own, and keep `LOCKUP_RATIO` equal to the asset's real pixel ratio or Next will stretch it. `camilot-logo-light.png` is the reversed lockup for dark surfaces, currently only the auth panel: its wordmark is white and the mark's navy is lifted to a brighter indigo, because the brand navy sits at 1.02 contrast against `--primary` and would otherwise disappear. Regenerate that variant whenever the main lockup changes, and keep both files the same pixel size so they share one ratio.

Two layout rules are easy to regress. Give every `grid` a base column definition (`grid-cols-1` is `minmax(0,1fr)`); without one the implicit track has a min-content floor, so a long unbreakable string such as a creator handle widens the whole page instead of truncating. For the same reason, a grid or flex item that contains truncating text needs `min-w-0`, since `min-width: auto` otherwise holds it at its content width.

## Checks

```bash
npm run verify
npm run lint
```
