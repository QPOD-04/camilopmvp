-- Cadence schema for Supabase / Postgres.
-- The running MVP uses the local JSON provider until DATA_PROVIDER=supabase
-- is implemented against this schema. Do not put secrets in this file.

create table if not exists plans (
  id text primary key,
  name text not null,
  monthly_credits integer not null,
  price_monthly numeric,
  currency text,
  billing_provider text,
  active boolean not null default true,
  description text not null default ''
);

create table if not exists users (
  id uuid primary key,
  name text not null,
  email text not null unique,
  company_name text not null,
  role text not null check (role in ('brand', 'admin')),
  created_at timestamptz not null default now(),
  onboarding_complete boolean not null default false
);

create table if not exists brands (
  id uuid primary key,
  user_id uuid not null references users(id),
  website_url text,
  document_name text,
  document_text text,
  manual_description text,
  profile jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists campaigns (
  id uuid primary key,
  user_id uuid not null references users(id),
  brand_id uuid not null references brands(id),
  name text not null,
  status text not null,
  mode text not null,
  primary_goal text,
  secondary_goals text[] not null default '{}',
  success_definition text,
  audience jsonb not null,
  currency text not null,
  budget numeric not null default 0,
  creator_count_mode text not null,
  requested_creator_count integer,
  timing jsonb not null,
  sourcing_requested_at timestamptz,
  sourcing_completed_at timestamptz,
  shortlist_approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists campaign_strategies (
  id uuid primary key,
  campaign_id uuid not null references campaigns(id),
  provider text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists creators (
  id uuid primary key,
  name text not null,
  handle text not null,
  platform text not null,
  country text not null,
  city text,
  niche text not null,
  sub_niches text[] not null default '{}',
  tier text not null,
  languages text[] not null default '{}',
  content_formats text[] not null default '{}',
  creator_type text,
  previous_categories text[] not null default '{}',
  internal_notes text,
  status text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (handle, platform)
);

create table if not exists creator_metrics (
  creator_id uuid primary key references creators(id) on delete cascade,
  followers integer not null,
  average_views integer not null,
  engagement_rate numeric not null,
  audience_age text,
  audience_age_mix jsonb not null,
  audience_gender jsonb not null,
  audience_geography jsonb not null,
  average_video_duration_sec integer,
  estimated_rate_min numeric,
  estimated_rate_max numeric,
  rate_currency text,
  last_verified_at date
);

create table if not exists creator_tags (
  creator_id uuid not null references creators(id) on delete cascade,
  tag text not null,
  primary key (creator_id, tag)
);

create table if not exists campaign_creators (
  id uuid primary key,
  campaign_id uuid not null references campaigns(id),
  creator_id uuid not null references creators(id),
  relationship text not null,
  visibility text not null,
  source text not null,
  workflow_status text not null,
  fit jsonb not null,
  activated_at timestamptz,
  credits_charged integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, creator_id)
);

create table if not exists creator_shortlists (
  id uuid primary key,
  user_id uuid not null references users(id),
  creator_id uuid not null references creators(id),
  created_at timestamptz not null default now(),
  unique (user_id, creator_id)
);

create table if not exists credit_accounts (
  id uuid primary key,
  user_id uuid not null unique references users(id),
  plan_id text not null references plans(id),
  balance integer not null check (balance >= 0),
  allowance integer not null,
  used_this_cycle integer not null default 0,
  cycle_start timestamptz not null,
  cycle_end timestamptz not null,
  updated_at timestamptz not null default now()
);

create table if not exists credit_transactions (
  id uuid primary key,
  user_id uuid not null references users(id),
  account_id uuid not null references credit_accounts(id),
  campaign_id uuid references campaigns(id),
  creator_id uuid references creators(id),
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  reason text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists managed_requests (
  id uuid primary key,
  user_id uuid not null references users(id),
  campaign_id uuid not null references campaigns(id),
  name text not null,
  email text not null,
  budget numeric not null,
  currency text not null,
  creator_count integer not null,
  deadline date,
  requirements text,
  notes text,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists admin_notes (
  id uuid primary key,
  author_id uuid not null references users(id),
  target_type text not null,
  target_id uuid not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- Future billing tables. Unused by the MVP.
create table if not exists payment_intents (
  id uuid primary key,
  user_id uuid not null references users(id),
  provider text,
  provider_ref text,
  amount numeric,
  currency text,
  status text,
  created_at timestamptz not null default now()
);
