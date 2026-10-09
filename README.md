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

There is no built-in admin account. On Supabase, promote a trusted account by setting `role = 'admin'` on its `public.users` row from the SQL editor. In local file mode, set `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD` to seed one. The e2e scripts read `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`.

## Brand and creator accounts

Camilot has three server-side roles: `admin`, `brand`, and `creator`. The role is stored on `public.users` and cannot be changed by the account holder. Nobody can assign themselves admin.

- `/signup` chooses Brand or Creator once. `/login` does not ask again.
- Brand onboarding: `/brand/onboarding` → `/brand/dashboard`
- Creator onboarding: `/creator/onboarding` → `/creator/dashboard`
- Incomplete onboarding cannot be skipped by visiting a dashboard URL
- A creator account links to an existing imported `creators` row when the authenticated email uniquely matches `creator_contacts.email`. Zero matches create one new creator. Two or more matches are left for admin resolution and are never merged.

Google OAuth uses the existing Supabase provider. After the session is established, `/api/auth/next` applies a first-time creator intent (only while onboarding has not started) and routes to the correct workspace.

## What is real in this MVP

- Email and password accounts, Google OAuth, sessions, and password reset
- Role-aware signup, onboarding, dashboards, and settings for brands and creators
- Brand onboarding from a URL, a PDF or text file, or a written description
- Campaign brief, deterministic strategy, and optional external model providers
- Influencer, affiliate, and clipping campaigns with a persisted lifecycle
- Brand creator discovery (public fields only), explainable matching, shortlist, invite, apply
- Negotiation with versioned terms, briefs, versioned content approvals, manual publishing
- Affiliate tracking links (`/r/{code}`), click RPC, conversion ingest, creator/brand stats
- Clipping jobs, applications, versioned submissions, ledger payouts
- In-app notifications; email when `RESEND_API_KEY` is set
- Credits, immutable transactions, shortlist, and activation with idempotency
- Admin: creator database, CSV import, merge candidates, disputes, payout ledger, AI run log, system events
- Fictional demo creators (labelled Demo), search, fit scores, and reasons

## What still needs credentials or is intentionally not faked

- **Strategy model.** `AI_PROVIDER=mock` (the default) uses the built-in planner. `openai`, `anthropic`, or `gemini` are used only when the matching API key is set. Keys stay on the server. If a provider fails, the built-in planner is used and labeled.
- **Email.** Product email uses Resend. Set `RESEND_API_KEY`, optional `EMAIL_FROM`, and `APP_URL`, plus the service-role key (`SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY`) so the server can look up the recipient's address. Without them, notifications stay in-app and `email_status` is `skipped`.
- **Affiliate webhook.** `POST /api/affiliate/convert` requires `AFFILIATE_WEBHOOK_SECRET`. Unauthenticated ingest also needs `SUPABASE_SERVICE_ROLE_KEY`. Brands can still record conversions while signed in.
- **Payments.** The payout ledger is real. No Stripe/Razorpay transfer is attempted. Admin marks `owed → approved → processing → paid` with a reference.
- **Social publish APIs.** Instagram, YouTube, and TikTok are not connected. Creators enter a post URL. Camilot does not claim it published the post.
- **Creators.** The seed is fictional. Import real records through admin CSV or the creator form.
- **Password reset email** uses Supabase Auth email. The reset screen shows a one-time link when delivery is not configured.

Copy `.env.example` to `.env.local` if you add provider keys. Do not commit secrets.

## Run checks

```bash
npm run typecheck
npm run lint
npm run build
npm run verify
npm run e2e   # needs a server on http://127.0.0.1:43123 pointed at a TEST Supabase project
```

The browser tests create real accounts. They refuse to run unless `NEXT_PUBLIC_SUPABASE_URL` is set to a non-production project in the shell that starts the server and runs the tests, and they generate a new password every run. Admin steps also need `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` for an admin in that test project.

```bash
```

## Admin panel

`/admin` is operator-only: `requireAdmin()` gates the layout, every page re-checks it, and the route handlers under `/api/admin` return 401 or 403 rather than redirecting. The navigation declares ten modules in `lib/admin/nav.ts`, which is the single source for the module row, the page row beneath it, and the active-section match.

Creator database, import, merge review, campaign lifecycle, affiliate conversions, clipping jobs, payout ledger, AI run log, and system events are live tables. Overview tiles are row counts. Nothing in the panel prints an invented number; `lib/admin/display.ts` is the single place a missing value becomes `--`.

### Creator data model

`creators` was extended rather than forked, because `campaign_creators`, `creator_metrics`, `creator_tags` and `creator_shortlists` all reference `creators.id` and brand discovery reads the table directly. Per-platform data lives in `creator_platforms` (one row per creator per platform), with audience, rates, availability and performance in their own tables. `creators.handle` and `creators.platform` stay populated with the primary platform so existing discovery and matching keep working.

Every creator carries an immutable `creator_code` (`CAM-000001`) assigned by a sequence-backed trigger. A second trigger raises if an issued code is ever changed. The editor never offers the code or the primary key as a field.

YouTube subscriber counts and Instagram/TikTok follower counts are stored in separate columns. `audience_size` is a generated coalesce used only for ranking; the UI never presents it as "followers".

The Creator Database page queries through `admin_creator_search`, which applies search, filters, sorting and the page window in one statement. It does not load the network into the browser to filter it. Search covers name, creator code, channel name, handle, URL, and — for admin sessions only — email.

A creator with no known follower count gets no `creator_metrics` row, and `creatorCatalog()` skips creators without metrics. Such a creator is therefore held in the admin database and never reaches brand discovery with a guessed follower band; the Overview page reports the size of that enrichment backlog.

Archiving sets `status = 'archived'` and records who did it. Nothing is deleted: performance snapshots, deliverables and campaign links stay on the creator, so going inactive never erases what they did.

### Creator performance

`creator_performance` is a history of snapshots, not a current-state row. The unique constraint that used to force one row per creator per campaign per content type was dropped so two campaigns, or two reports of the same campaign, can coexist. Cost efficiency (CPM, CPC, CPA, CPE) is generated from spend plus the matching delivery figure and is null when either input is missing.

`creator_deliverables` records the production timeline with creator-controlled timestamps (submissions) separate from brand-controlled ones (approvals). Hours are generated from those pairs so brand approval delays are never counted against the creator. The table is empty until the campaign workflow writes to it; every screen reading it says so.

`creator_match_inputs` is a view of the public signals a future matching engine will score on. It contains no email, phone, notes, rating or blacklist reason.

### Creator privacy

Row-level security is row-level, not column-level, and column grants would break the `select("*")` the app relies on. Contact details and internal operational fields therefore live in separate tables — `creator_contacts` and `creator_internal` — whose only policy requires `public.is_admin()`. `creators.internal_notes` was migrated into `creator_internal` and the column dropped. A brand session reading those tables directly gets zero rows, not filtered columns.

### Creator CSV import

Download the template from the Creator Database or `/api/admin/creators/template`, then upload it at `/admin/creators/import`. The workflow is template, upload, validate, preview, confirm, import; nothing is written until the preview is confirmed, and confirming re-uploads the file so the server re-parses and re-plans it rather than trusting the browser's copy.

A row needs a full name and one social platform carrying both a channel name and a URL to create a creator. Everything else is optional and absence is stored as absence. A row that names an existing creator by code or email may omit channel details entirely, so an enrichment sheet adding rates or audience data does not have to restate them.

Duplicates resolve on creator code, then email, then platform plus channel handle, against both the database and earlier rows of the same file. An update only writes cells the CSV supplied, so blanks leave existing values intact. Numbers normalise across representations of the same value (`125K`, `1,25,000` and `125000` are all 125000; `₹25,000` is 25000; `4.6%` is 4.6) and anything unparseable becomes null rather than zero.

Rejected rows are listed with their reason and downloadable as an error CSV, both during the preview and afterwards from the import record. Each run is written to `creator_imports` with its issues, and to `admin_events`.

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

Brand assets live in `public/camilot` (not `public/brand`, which would collide with the authenticated `/brand` workspace) and, for the favicon and app icons, at the `app/icon.png`, `app/apple-icon.png`, and `app/favicon.ico` file conventions. Render the lockup through `components/camilot/logo.tsx` rather than an `<Image>` of your own, and keep `LOCKUP_RATIO` equal to the asset's real pixel ratio or Next will stretch it. `camilot-logo-light.png` is the reversed lockup for dark surfaces, currently only the auth panel: its wordmark is white and the mark's navy is lifted to a brighter indigo, because the brand navy sits at 1.02 contrast against `--primary` and would otherwise disappear. Regenerate that variant whenever the main lockup changes, and keep both files the same pixel size so they share one ratio.

Two layout rules are easy to regress. Give every `grid` a base column definition (`grid-cols-1` is `minmax(0,1fr)`); without one the implicit track has a min-content floor, so a long unbreakable string such as a creator handle widens the whole page instead of truncating. For the same reason, a grid or flex item that contains truncating text needs `min-w-0`, since `min-width: auto` otherwise holds it at its content width.

## Checks

```bash
npm run verify
npm run lint
```
