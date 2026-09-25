-- Admin creator database foundation.
--
-- Extends public.creators rather than forking it: campaign_creators, creator_metrics,
-- creator_tags and creator_shortlists all reference creators.id, and brand discovery
-- reads the table directly, so a parallel creator table would split the dataset.
--
-- Two rules drive the shape below.
--
-- 1. creators is one row per platform (unique (handle, platform)). A creator who is on
--    Instagram and YouTube is therefore one row plus rows in creator_platforms, which is
--    the source of truth for per-platform data. creators.handle/platform stay populated
--    with the primary platform so existing discovery and matching keep working.
--
-- 2. Policy creators_read allows every authenticated user to select every column of
--    creators. Row level security cannot restrict columns, and column grants would break
--    the select("*") the app relies on. Contact details and internal operational fields
--    therefore live in creator_contacts and creator_internal, which brands cannot read at
--    all. internal_notes moves out of creators for the same reason.

create extension if not exists pgcrypto with schema extensions;

-- Human readable creator code: CAM-000001. Unique, immutable, never reused, and
-- independent of email and social handles. A sequence guarantees codes are not reused
-- even if a creator row is deleted.
create sequence if not exists public.creator_code_seq as bigint start with 1 increment by 1;

-- country, niche and tier are NOT NULL with no default, which would force the importer to
-- invent values for a creator supplied as a name plus one channel. Defaulting them to the
-- empty string lets absence be stored as absence; the UI renders it as "--".
--
-- tier stays empty until a follower count is known. A creator with no follower data also
-- gets no creator_metrics row, and creatorCatalog() skips creators without metrics, so such
-- a creator is held in the admin database and never reaches brand discovery or matching
-- with a guessed follower band.
alter table public.creators alter column country set default '';
alter table public.creators alter column niche set default '';
alter table public.creators alter column tier set default '';

alter table public.creators add column if not exists creator_code text;
alter table public.creators add column if not exists gender text;
alter table public.creators add column if not exists state text not null default '';
alter table public.creators add column if not exists bio text not null default '';
alter table public.creators add column if not exists primary_category text not null default '';
alter table public.creators add column if not exists secondary_categories text[] not null default '{}';
alter table public.creators add column if not exists content_types text[] not null default '{}';
alter table public.creators add column if not exists verification_status text not null default 'unverified';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'creators_verification_status_check') then
    alter table public.creators add constraint creators_verification_status_check
      check (verification_status in ('unverified', 'pending', 'verified', 'rejected'));
  end if;
end $$;

create or replace function public.next_creator_code()
returns text
language sql
volatile
as $$
  select 'CAM-' || lpad(nextval('public.creator_code_seq')::text, 6, '0');
$$;

-- Backfill in a stable order so existing creators get codes deterministically.
do $$
declare
  target record;
begin
  for target in select id from public.creators where creator_code is null order by created_at, id loop
    update public.creators set creator_code = public.next_creator_code() where id = target.id;
  end loop;
end $$;

create unique index if not exists creators_creator_code_key on public.creators (creator_code);

-- Assign a code to any creator inserted without one, and refuse to let an existing code
-- change: the code is immutable once issued.
create or replace function public.creators_assign_code()
returns trigger
language plpgsql
as $$
begin
  if new.creator_code is null or btrim(new.creator_code) = '' then
    new.creator_code := public.next_creator_code();
  end if;
  return new;
end $$;

drop trigger if exists creators_assign_code_trigger on public.creators;
create trigger creators_assign_code_trigger
  before insert on public.creators
  for each row execute function public.creators_assign_code();

create or replace function public.creators_freeze_code()
returns trigger
language plpgsql
as $$
begin
  if old.creator_code is not null and new.creator_code is distinct from old.creator_code then
    raise exception 'creator_code is immutable (attempted % -> %)', old.creator_code, new.creator_code;
  end if;
  return new;
end $$;

drop trigger if exists creators_freeze_code_trigger on public.creators;
create trigger creators_freeze_code_trigger
  before update on public.creators
  for each row execute function public.creators_freeze_code();

-- Per-platform data. One row per creator per platform, so a creator can hold Instagram,
-- YouTube and TikTok at once. Every metric is nullable: a creator is imported on name
-- plus one channel and enriched later.
create table if not exists public.creator_platforms (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null references public.creators (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'youtube', 'tiktok')),
  channel_name text not null,
  url text not null,
  followers bigint,
  average_views bigint,
  average_likes bigint,
  engagement_rate numeric,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (creator_id, platform)
);

create index if not exists creator_platforms_creator_idx on public.creator_platforms (creator_id);
create index if not exists creator_platforms_channel_idx on public.creator_platforms (platform, lower(channel_name));

create table if not exists public.creator_audience (
  creator_id text primary key references public.creators (id) on delete cascade,
  gender_male_pct numeric,
  gender_female_pct numeric,
  age_13_17_pct numeric,
  age_18_24_pct numeric,
  age_25_34_pct numeric,
  age_35_44_pct numeric,
  age_45_plus_pct numeric,
  top_cities text[] not null default '{}',
  top_states text[] not null default '{}',
  top_countries text[] not null default '{}',
  languages text[] not null default '{}',
  interests text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.creator_rates (
  creator_id text primary key references public.creators (id) on delete cascade,
  currency text not null default 'INR',
  reel_rate numeric,
  story_rate numeric,
  post_rate numeric,
  youtube_video_rate numeric,
  youtube_short_rate numeric,
  bundle_rate numeric,
  affiliate_commission_preference text,
  updated_at timestamptz not null default now()
);

create table if not exists public.creator_availability (
  creator_id text primary key references public.creators (id) on delete cascade,
  turnaround_days integer,
  available_for_brand_deals boolean,
  available_for_affiliate boolean,
  available_for_clipping boolean,
  updated_at timestamptz not null default now()
);

-- Performance foundation. Rows are written by the campaign systems later; nothing in this
-- migration populates it, so the admin UI reads an empty table and shows "No data yet".
create table if not exists public.creator_performance (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null references public.creators (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  campaign_category text,
  campaign_objective text,
  content_type text,
  views bigint,
  reach bigint,
  engagement bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  saves bigint,
  clicks bigint,
  conversions bigint,
  revenue numeric,
  creator_execution_hours numeric,
  brand_waiting_hours numeric,
  revisions integer,
  published_at timestamptz,
  repeat_selection boolean not null default false,
  created_at timestamptz not null default now(),
  unique (creator_id, campaign_id, content_type)
);

create index if not exists creator_performance_creator_idx on public.creator_performance (creator_id);

-- Contact details. Admin only: this is the table the brand-facing product must never read.
create table if not exists public.creator_contacts (
  creator_id text primary key references public.creators (id) on delete cascade,
  email text,
  phone text,
  date_of_birth date,
  updated_at timestamptz not null default now()
);

create index if not exists creator_contacts_email_idx on public.creator_contacts (lower(email));

-- Internal operational fields. Admin only, for the same reason as creator_contacts.
create table if not exists public.creator_internal (
  creator_id text primary key references public.creators (id) on delete cascade,
  source text,
  relationship_owner text,
  internal_notes text not null default '',
  internal_rating numeric check (internal_rating is null or (internal_rating >= 0 and internal_rating <= 5)),
  blacklisted boolean not null default false,
  blacklist_reason text,
  updated_at timestamptz not null default now()
);

-- Move existing internal notes out of creators so brands cannot read them, then drop the
-- column. Nothing is lost: the text lands in the admin-only table first.
insert into public.creator_internal (creator_id, internal_notes)
select id, coalesce(internal_notes, '')
from public.creators
where coalesce(internal_notes, '') <> ''
on conflict (creator_id) do update set internal_notes = excluded.internal_notes;

alter table public.creators drop column if exists internal_notes;

-- Import history.
create table if not exists public.creator_imports (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  uploaded_by uuid references public.users (id) on delete set null,
  uploaded_by_name text not null default '',
  total_rows integer not null default 0,
  created_count integer not null default 0,
  updated_count integer not null default 0,
  invalid_count integer not null default 0,
  skipped_count integer not null default 0,
  status text not null default 'completed' check (status in ('completed', 'failed')),
  error text,
  created_at timestamptz not null default now()
);

create index if not exists creator_imports_created_idx on public.creator_imports (created_at desc);

-- One row per rejected CSV row, keeping the original line so an error CSV can be rebuilt.
create table if not exists public.creator_import_issues (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.creator_imports (id) on delete cascade,
  row_number integer not null,
  creator_name text,
  problem text not null,
  raw jsonb not null default '{}'::jsonb
);

create index if not exists creator_import_issues_import_idx on public.creator_import_issues (import_id);

-- Admin event log, for the admin controls foundation.
create table if not exists public.admin_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users (id) on delete set null,
  actor_name text not null default '',
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_events_created_idx on public.admin_events (created_at desc);

-- Feature flags, for the system module foundation.
create table if not exists public.feature_flags (
  key text primary key,
  description text not null default '',
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users (id) on delete set null
);

alter table public.creator_platforms enable row level security;
alter table public.creator_audience enable row level security;
alter table public.creator_rates enable row level security;
alter table public.creator_availability enable row level security;
alter table public.creator_performance enable row level security;
alter table public.creator_contacts enable row level security;
alter table public.creator_internal enable row level security;
alter table public.creator_imports enable row level security;
alter table public.creator_import_issues enable row level security;
alter table public.admin_events enable row level security;
alter table public.feature_flags enable row level security;

drop policy if exists creator_platforms_read on public.creator_platforms;
drop policy if exists creator_platforms_write on public.creator_platforms;
drop policy if exists creator_audience_read on public.creator_audience;
drop policy if exists creator_audience_write on public.creator_audience;
drop policy if exists creator_rates_read on public.creator_rates;
drop policy if exists creator_rates_write on public.creator_rates;
drop policy if exists creator_availability_read on public.creator_availability;
drop policy if exists creator_availability_write on public.creator_availability;
drop policy if exists creator_performance_read on public.creator_performance;
drop policy if exists creator_performance_write on public.creator_performance;
drop policy if exists creator_contacts_admin on public.creator_contacts;
drop policy if exists creator_internal_admin on public.creator_internal;
drop policy if exists creator_imports_admin on public.creator_imports;
drop policy if exists creator_import_issues_admin on public.creator_import_issues;
drop policy if exists admin_events_admin on public.admin_events;
drop policy if exists feature_flags_read on public.feature_flags;
drop policy if exists feature_flags_write on public.feature_flags;

-- Non-sensitive creator facts stay readable by brands, matching the existing
-- creators_read policy so discovery can show platforms, audience and rates.
create policy creator_platforms_read on public.creator_platforms for select to authenticated using (true);
create policy creator_platforms_write on public.creator_platforms for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_audience_read on public.creator_audience for select to authenticated using (true);
create policy creator_audience_write on public.creator_audience for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_rates_read on public.creator_rates for select to authenticated using (true);
create policy creator_rates_write on public.creator_rates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_availability_read on public.creator_availability for select to authenticated using (true);
create policy creator_availability_write on public.creator_availability for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_performance_read on public.creator_performance for select to authenticated using (true);
create policy creator_performance_write on public.creator_performance for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Contact and internal data: no read path for brands at all.
create policy creator_contacts_admin on public.creator_contacts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_internal_admin on public.creator_internal for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_imports_admin on public.creator_imports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy creator_import_issues_admin on public.creator_import_issues for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy admin_events_admin on public.admin_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy feature_flags_read on public.feature_flags for select to authenticated using (true);
create policy feature_flags_write on public.feature_flags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Backfill creator_platforms from the legacy single-platform columns so the admin database
-- shows the existing network on first load. The legacy row is the primary platform.
insert into public.creator_platforms (creator_id, platform, channel_name, url, followers, average_views, engagement_rate, is_primary)
select
  c.id,
  c.platform,
  c.handle,
  case c.platform
    when 'instagram' then 'https://instagram.com/' || c.handle
    when 'youtube' then 'https://youtube.com/@' || c.handle
    else 'https://tiktok.com/@' || c.handle
  end,
  m.followers,
  m.average_views,
  m.engagement_rate,
  true
from public.creators c
left join public.creator_metrics m on m.creator_id = c.id
on conflict (creator_id, platform) do nothing;

-- Mirror the legacy niche into primary_category so the database table is not empty.
update public.creators set primary_category = niche where primary_category = '' and niche <> '';
