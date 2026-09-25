-- Product execution: campaign lifecycle, applications, content, affiliate, clipping,
-- notifications, payouts, disputes, and audit. Extends existing campaigns rather than
-- forking them.

-- ---------------------------------------------------------------------------
-- Campaigns: product type + lifecycle
-- ---------------------------------------------------------------------------

alter table public.campaigns add column if not exists product_type text not null default 'influencer';
alter table public.campaigns add column if not exists lifecycle text not null default 'draft';
alter table public.campaigns add column if not exists description text not null default '';
alter table public.campaigns add column if not exists product_service text not null default '';
alter table public.campaigns add column if not exists platforms text[] not null default '{}';
alter table public.campaigns add column if not exists categories text[] not null default '{}';
alter table public.campaigns add column if not exists niches text[] not null default '{}';
alter table public.campaigns add column if not exists content_types text[] not null default '{}';
alter table public.campaigns add column if not exists deliverables text not null default '';
alter table public.campaigns add column if not exists follower_min integer;
alter table public.campaigns add column if not exists follower_max integer;
alter table public.campaigns add column if not exists engagement_min numeric;
alter table public.campaigns add column if not exists engagement_max numeric;
alter table public.campaigns add column if not exists launch_date date;
alter table public.campaigns add column if not exists additional_requirements text not null default '';
alter table public.campaigns add column if not exists creator_visible boolean not null default false;
alter table public.campaigns add column if not exists application_deadline date;
alter table public.campaigns add column if not exists compensation_model text not null default 'flat';
alter table public.campaigns add column if not exists compensation_amount numeric;
alter table public.campaigns add column if not exists archived_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'campaigns_product_type_check') then
    alter table public.campaigns add constraint campaigns_product_type_check
      check (product_type in ('influencer', 'affiliate', 'clipping'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'campaigns_lifecycle_check') then
    alter table public.campaigns add constraint campaigns_lifecycle_check
      check (lifecycle in (
        'draft','strategy_generated','strategy_approved','creator_selection','negotiation',
        'finalized','brief_sent','script_review','raw_video_review','final_video_review',
        'scheduled','published','completed','paused','cancelled','archived'
      ));
  end if;
end $$;

update public.campaigns set lifecycle = case status
  when 'strategy_ready' then 'strategy_generated'
  when 'creator_sourcing' then 'creator_selection'
  when 'recommendations_ready' then 'creator_selection'
  when 'active' then 'finalized'
  else 'draft'
end
where lifecycle = 'draft' and status is distinct from 'draft';

-- ---------------------------------------------------------------------------
-- Strategy versions
-- ---------------------------------------------------------------------------

alter table public.campaign_strategies add column if not exists version integer not null default 1;
alter table public.campaign_strategies add column if not exists status text not null default 'generated';
alter table public.campaign_strategies add column if not exists generated_by uuid references public.users (id) on delete set null;
alter table public.campaign_strategies add column if not exists approved_at timestamptz;
alter table public.campaign_strategies add column if not exists approved_by uuid references public.users (id) on delete set null;
alter table public.campaign_strategies add column if not exists edited_at timestamptz;
alter table public.campaign_strategies add column if not exists model text;
alter table public.campaign_strategies add column if not exists latency_ms integer;
alter table public.campaign_strategies add column if not exists input_tokens integer;
alter table public.campaign_strategies add column if not exists output_tokens integer;
alter table public.campaign_strategies add column if not exists error text;
alter table public.campaign_strategies add column if not exists requirements jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'campaign_strategies_status_check') then
    alter table public.campaign_strategies add constraint campaign_strategies_status_check
      check (status in ('draft','generated','edited','approved'));
  end if;
end $$;

alter table public.campaign_strategies drop constraint if exists campaign_strategies_campaign_id_key;
create unique index if not exists campaign_strategies_campaign_version_key
  on public.campaign_strategies (campaign_id, version);

-- ---------------------------------------------------------------------------
-- Shared primitives
-- ---------------------------------------------------------------------------

create table if not exists public.idempotency_keys (
  key text primary key,
  user_id uuid references public.users (id) on delete set null,
  action text not null,
  resource_id text,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete set null,
  role text,
  name text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_name_idx on public.analytics_events (name, created_at desc);
create index if not exists analytics_events_entity_idx on public.analytics_events (entity_type, entity_id);

create table if not exists public.system_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  severity text not null default 'info' check (severity in ('info','warning','error')),
  source text not null default '',
  message text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists system_events_kind_idx on public.system_events (kind, created_at desc);

create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  provider text not null,
  model text,
  campaign_id text references public.campaigns (id) on delete set null,
  actor_id uuid references public.users (id) on delete set null,
  success boolean not null,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists ai_runs_created_idx on public.ai_runs (created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  body text not null,
  href text not null default '',
  kind text not null default 'info',
  read_at timestamptz,
  email_status text not null default 'skipped',
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  actor_id uuid references public.users (id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null default 'campaign',
  entity_id text not null default '',
  old_state text,
  new_state text,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists campaign_events_campaign_idx on public.campaign_events (campaign_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Applications, invitations, shortlist notes
-- ---------------------------------------------------------------------------

create table if not exists public.campaign_applications (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  message text not null default '',
  proposed_rate numeric,
  proposed_deliverables text not null default '',
  status text not null default 'applied' check (status in ('applied','withdrawn','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, creator_id)
);

create table if not exists public.campaign_invitations (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  invited_by uuid not null references public.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','accepted','declined','expired')),
  message text not null default '',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (campaign_id, creator_id)
);

alter table public.campaign_creators add column if not exists added_by uuid references public.users (id) on delete set null;
alter table public.campaign_creators add column if not exists reason text not null default '';
alter table public.campaign_creators add column if not exists notes text not null default '';
alter table public.campaign_creators add column if not exists match_reasons text[] not null default '{}';
alter table public.campaign_creators add column if not exists selected boolean;
alter table public.campaign_creators add column if not exists outcome text;

-- ---------------------------------------------------------------------------
-- Negotiation
-- ---------------------------------------------------------------------------

create table if not exists public.negotiations (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  status text not null default 'open' check (status in ('open','agreed','cancelled')),
  finalized_terms jsonb,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, creator_id)
);

create table if not exists public.negotiation_messages (
  id uuid primary key default gen_random_uuid(),
  negotiation_id uuid not null references public.negotiations (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  author_role text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.negotiation_terms (
  id uuid primary key default gen_random_uuid(),
  negotiation_id uuid not null references public.negotiations (id) on delete cascade,
  version integer not null,
  rate numeric,
  currency text not null default 'INR',
  deliverables text not null default '',
  timeline text not null default '',
  usage_rights text not null default '',
  revisions integer,
  posting_date date,
  extras jsonb not null default '{}'::jsonb,
  proposed_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (negotiation_id, version)
);

-- ---------------------------------------------------------------------------
-- Brief + content + publishing
-- ---------------------------------------------------------------------------

create table if not exists public.campaign_briefs (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text references public.creators (id) on delete cascade,
  objective text not null default '',
  key_message text not null default '',
  product_information text not null default '',
  talking_points text not null default '',
  prohibited_claims text not null default '',
  deliverables text not null default '',
  content_format text not null default '',
  platform text not null default '',
  cta text not null default '',
  deadline date,
  usage_rights text not null default '',
  references_text text not null default '',
  guidelines text not null default '',
  sent_by uuid references public.users (id) on delete set null,
  sent_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists campaign_briefs_campaign_creator_key
  on public.campaign_briefs (campaign_id, coalesce(creator_id, ''));

create table if not exists public.content_submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  stage text not null check (stage in ('script','raw','final')),
  version integer not null,
  storage_path text,
  text_body text not null default '',
  submitted_by uuid references public.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','rejected')),
  unique (campaign_id, creator_id, stage, version)
);

create table if not exists public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.content_submissions (id) on delete cascade,
  reviewer_id uuid not null references public.users (id) on delete cascade,
  decision text not null check (decision in ('approved','changes_requested','rejected')),
  feedback text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.publications (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  platform text not null,
  scheduled_for timestamptz,
  published_at timestamptz,
  post_url text,
  verified_at timestamptz,
  verified_by uuid references public.users (id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled','published','verified')),
  created_at timestamptz not null default now(),
  unique (campaign_id, creator_id, platform)
);

create table if not exists public.creator_delivery_times (
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  brief_received_at timestamptz,
  script_submitted_at timestamptz,
  script_approved_at timestamptz,
  raw_submitted_at timestamptz,
  raw_approved_at timestamptz,
  final_submitted_at timestamptz,
  final_approved_at timestamptz,
  published_at timestamptz,
  primary key (campaign_id, creator_id)
);

-- ---------------------------------------------------------------------------
-- Affiliate
-- ---------------------------------------------------------------------------

create table if not exists public.affiliate_campaigns (
  campaign_id text primary key references public.campaigns (id) on delete cascade,
  model text not null check (model in ('cpa','cpi','cps')),
  commission_value numeric not null,
  currency text not null default 'INR',
  product_kind text not null check (product_kind in ('digital','app','saas')),
  destination_url text not null default ''
);

create table if not exists public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now(),
  unique (campaign_id, creator_id)
);

create table if not exists public.affiliate_clicks (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.affiliate_links (id) on delete cascade,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.affiliate_conversions (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.affiliate_links (id) on delete cascade,
  kind text not null check (kind in ('registration','install','sale')),
  revenue numeric,
  commission numeric,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Clipping
-- ---------------------------------------------------------------------------

create table if not exists public.clipping_jobs (
  id uuid primary key default gen_random_uuid(),
  brand_user_id uuid not null references public.users (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  title text not null,
  description text not null default '',
  source_url text not null default '',
  requirements text not null default '',
  examples text not null default '',
  clips_desired integer not null default 1,
  payout_amount numeric not null,
  currency text not null default 'INR',
  deadline date,
  platforms text[] not null default '{}',
  approval_criteria text not null default '',
  status text not null default 'open' check (status in ('open','closed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clipping_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.clipping_jobs (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  message text not null default '',
  status text not null default 'applied' check (status in ('applied','approved','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  unique (job_id, creator_id)
);

create table if not exists public.clipping_submissions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.clipping_jobs (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  version integer not null,
  storage_path text,
  url text not null default '',
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','rejected')),
  submitted_at timestamptz not null default now(),
  unique (job_id, creator_id, version)
);

create table if not exists public.clipping_reviews (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.clipping_submissions (id) on delete cascade,
  reviewer_id uuid not null references public.users (id) on delete cascade,
  decision text not null check (decision in ('approved','changes_requested','rejected')),
  feedback text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Payouts + disputes + merges
-- ---------------------------------------------------------------------------

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null references public.creators (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  source_type text not null check (source_type in ('influencer','affiliate','clipping')),
  source_id text not null,
  amount numeric not null,
  currency text not null default 'INR',
  status text not null default 'owed' check (status in ('owed','approved','processing','paid','failed')),
  reference text,
  processed_by uuid references public.users (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source_type, source_id)
);

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references public.users (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  creator_id text references public.creators (id) on delete set null,
  brand_user_id uuid references public.users (id) on delete set null,
  subject_type text not null default 'campaign',
  subject_id text not null default '',
  reason text not null,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  resolution text,
  resolved_by uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.creator_merge_reviews (
  id uuid primary key default gen_random_uuid(),
  left_creator_id text not null references public.creators (id) on delete cascade,
  right_creator_id text not null references public.creators (id) on delete cascade,
  status text not null default 'open' check (status in ('open','merged','kept_separate','cancelled')),
  canonical_id text references public.creators (id) on delete set null,
  decided_by uuid references public.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.credit_transactions add column if not exists idempotency_key text;
create unique index if not exists credit_transactions_idempotency_key
  on public.credit_transactions (idempotency_key) where idempotency_key is not null;

-- ---------------------------------------------------------------------------
-- Brand-facing creator search (no private columns)
-- ---------------------------------------------------------------------------

create or replace function public.brand_creator_search(
  p_search text default '',
  p_platform text default '',
  p_category text default '',
  p_country text default '',
  p_min_followers integer default null,
  p_max_followers integer default null,
  p_min_engagement numeric default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id text,
  name text,
  handle text,
  platform text,
  country text,
  city text,
  niche text,
  primary_category text,
  creator_type text,
  languages text[],
  content_types text[],
  followers bigint,
  average_views bigint,
  engagement_rate numeric,
  reel_rate numeric,
  turnaround_days integer,
  available_for_brand_deals boolean,
  available_for_affiliate boolean,
  available_for_clipping boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id, c.name, c.handle, c.platform, c.country, c.city, c.niche, c.primary_category, c.creator_type,
    c.languages, c.content_types,
    coalesce(p.followers, p.subscribers) as followers,
    p.average_views,
    p.engagement_rate,
    r.reel_rate,
    a.turnaround_days,
    a.available_for_brand_deals,
    a.available_for_affiliate,
    a.available_for_clipping
  from public.creators c
  left join lateral (
    select * from public.creator_platforms cp where cp.creator_id = c.id order by cp.is_primary desc limit 1
  ) p on true
  left join public.creator_rates r on r.creator_id = c.id
  left join public.creator_availability a on a.creator_id = c.id
  where c.status = 'active'
    and not exists (select 1 from public.creator_internal i where i.creator_id = c.id and i.blacklisted)
    and (p_search = '' or c.name ilike '%' || p_search || '%' or c.handle ilike '%' || p_search || '%' or c.niche ilike '%' || p_search || '%')
    and (p_platform = '' or c.platform = p_platform or exists (select 1 from public.creator_platforms x where x.creator_id = c.id and x.platform = p_platform))
    and (p_category = '' or c.primary_category ilike '%' || p_category || '%' or c.niche ilike '%' || p_category || '%')
    and (p_country = '' or c.country ilike '%' || p_country || '%')
    and (p_min_followers is null or coalesce(p.followers, p.subscribers, 0) >= p_min_followers)
    and (p_max_followers is null or coalesce(p.followers, p.subscribers, 0) <= p_max_followers)
    and (p_min_engagement is null or coalesce(p.engagement_rate, 0) >= p_min_engagement)
  order by coalesce(p.followers, p.subscribers, 0) desc, c.name
  limit greatest(1, least(p_limit, 50))
  offset greatest(0, p_offset);
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.idempotency_keys enable row level security;
alter table public.analytics_events enable row level security;
alter table public.system_events enable row level security;
alter table public.ai_runs enable row level security;
alter table public.notifications enable row level security;
alter table public.campaign_events enable row level security;
alter table public.campaign_applications enable row level security;
alter table public.campaign_invitations enable row level security;
alter table public.negotiations enable row level security;
alter table public.negotiation_messages enable row level security;
alter table public.negotiation_terms enable row level security;
alter table public.campaign_briefs enable row level security;
alter table public.content_submissions enable row level security;
alter table public.content_reviews enable row level security;
alter table public.publications enable row level security;
alter table public.creator_delivery_times enable row level security;
alter table public.affiliate_campaigns enable row level security;
alter table public.affiliate_links enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.affiliate_conversions enable row level security;
alter table public.clipping_jobs enable row level security;
alter table public.clipping_applications enable row level security;
alter table public.clipping_submissions enable row level security;
alter table public.clipping_reviews enable row level security;
alter table public.payouts enable row level security;
alter table public.disputes enable row level security;
alter table public.creator_merge_reviews enable row level security;

create or replace function public.is_campaign_owner(target text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.campaigns where id = target and user_id = auth.uid());
$$;

create or replace function public.is_campaign_creator(target text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.campaign_creators cc
    join public.creators c on c.id = cc.creator_id
    where cc.campaign_id = target and c.account_user_id = auth.uid()
  ) or exists (
    select 1 from public.campaign_applications a
    where a.campaign_id = target and a.user_id = auth.uid()
  ) or exists (
    select 1 from public.campaign_invitations i
    join public.creators c on c.id = i.creator_id
    where i.campaign_id = target and c.account_user_id = auth.uid()
  );
$$;

drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists campaign_events_read on public.campaign_events;
create policy campaign_events_read on public.campaign_events for select to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id));
drop policy if exists campaign_events_write on public.campaign_events;
create policy campaign_events_write on public.campaign_events for insert to authenticated
  with check (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id));

drop policy if exists applications_access on public.campaign_applications;
create policy applications_access on public.campaign_applications for all to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.is_campaign_owner(campaign_id))
  with check (public.is_admin() or user_id = auth.uid() or public.is_campaign_owner(campaign_id));

drop policy if exists invitations_access on public.campaign_invitations;
create policy invitations_access on public.campaign_invitations for all to authenticated
  using (
    public.is_admin() or public.is_campaign_owner(campaign_id)
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
  )
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

drop policy if exists negotiations_access on public.negotiations;
create policy negotiations_access on public.negotiations for all to authenticated
  using (
    public.is_admin() or public.is_campaign_owner(campaign_id)
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
  )
  with check (
    public.is_admin() or public.is_campaign_owner(campaign_id)
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
  );

drop policy if exists negotiation_messages_access on public.negotiation_messages;
create policy negotiation_messages_access on public.negotiation_messages for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (public.is_campaign_owner(n.campaign_id) or public.is_campaign_creator(n.campaign_id))
    )
  )
  with check (
    public.is_admin() or author_id = auth.uid()
  );

drop policy if exists negotiation_terms_access on public.negotiation_terms;
create policy negotiation_terms_access on public.negotiation_terms for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (public.is_campaign_owner(n.campaign_id) or public.is_campaign_creator(n.campaign_id))
    )
  )
  with check (
    public.is_admin() or exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (public.is_campaign_owner(n.campaign_id) or public.is_campaign_creator(n.campaign_id))
    )
  );

drop policy if exists briefs_access on public.campaign_briefs;
create policy briefs_access on public.campaign_briefs for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

drop policy if exists submissions_access on public.content_submissions;
create policy submissions_access on public.content_submissions for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_creator(campaign_id) or public.is_campaign_owner(campaign_id));

drop policy if exists reviews_access on public.content_reviews;
create policy reviews_access on public.content_reviews for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.content_submissions s
      where s.id = submission_id and (public.is_campaign_owner(s.campaign_id) or public.is_campaign_creator(s.campaign_id))
    )
  )
  with check (public.is_admin() or reviewer_id = auth.uid());

drop policy if exists publications_access on public.publications;
create policy publications_access on public.publications for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id));

drop policy if exists delivery_access on public.creator_delivery_times;
create policy delivery_access on public.creator_delivery_times for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id));

drop policy if exists affiliate_campaigns_access on public.affiliate_campaigns;
create policy affiliate_campaigns_access on public.affiliate_campaigns for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

drop policy if exists affiliate_links_access on public.affiliate_links;
create policy affiliate_links_access on public.affiliate_links for all to authenticated
  using (
    public.is_admin() or public.is_campaign_owner(campaign_id)
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
  )
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

drop policy if exists affiliate_clicks_access on public.affiliate_clicks;
create policy affiliate_clicks_access on public.affiliate_clicks for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.affiliate_links l
      where l.id = link_id and (public.is_campaign_owner(l.campaign_id) or exists (
        select 1 from public.creators c where c.id = l.creator_id and c.account_user_id = auth.uid()
      ))
    )
  );
create policy affiliate_clicks_insert on public.affiliate_clicks for insert to authenticated
  with check (true);

drop policy if exists affiliate_conversions_access on public.affiliate_conversions;
create policy affiliate_conversions_access on public.affiliate_conversions for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.affiliate_links l
      where l.id = link_id and (public.is_campaign_owner(l.campaign_id) or exists (
        select 1 from public.creators c where c.id = l.creator_id and c.account_user_id = auth.uid()
      ))
    )
  );
create policy affiliate_conversions_insert on public.affiliate_conversions for insert to authenticated
  with check (public.is_admin() or exists (
    select 1 from public.affiliate_links l where l.id = link_id and public.is_campaign_owner(l.campaign_id)
  ));

drop policy if exists clipping_jobs_access on public.clipping_jobs;
create policy clipping_jobs_access on public.clipping_jobs for select to authenticated using (true);
create policy clipping_jobs_write on public.clipping_jobs for all to authenticated
  using (public.is_admin() or brand_user_id = auth.uid())
  with check (public.is_admin() or brand_user_id = auth.uid());

drop policy if exists clipping_applications_access on public.clipping_applications;
create policy clipping_applications_access on public.clipping_applications for all to authenticated
  using (
    public.is_admin() or user_id = auth.uid()
    or exists (select 1 from public.clipping_jobs j where j.id = job_id and j.brand_user_id = auth.uid())
  )
  with check (public.is_admin() or user_id = auth.uid() or exists (
    select 1 from public.clipping_jobs j where j.id = job_id and j.brand_user_id = auth.uid()
  ));

drop policy if exists clipping_submissions_access on public.clipping_submissions;
create policy clipping_submissions_access on public.clipping_submissions for all to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
    or exists (select 1 from public.clipping_jobs j where j.id = job_id and j.brand_user_id = auth.uid())
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid())
    or exists (select 1 from public.clipping_jobs j where j.id = job_id and j.brand_user_id = auth.uid())
  );

drop policy if exists clipping_reviews_access on public.clipping_reviews;
create policy clipping_reviews_access on public.clipping_reviews for all to authenticated
  using (public.is_admin() or reviewer_id = auth.uid() or exists (
    select 1 from public.clipping_submissions s
    join public.clipping_jobs j on j.id = s.job_id
    where s.id = submission_id and (j.brand_user_id = auth.uid() or exists (
      select 1 from public.creators c where c.id = s.creator_id and c.account_user_id = auth.uid()
    ))
  ))
  with check (public.is_admin() or reviewer_id = auth.uid());

drop policy if exists payouts_access on public.payouts;
create policy payouts_access on public.payouts for select to authenticated
  using (public.is_admin() or user_id = auth.uid() or exists (
    select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid()
  ));
create policy payouts_admin_write on public.payouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists disputes_access on public.disputes;
create policy disputes_access on public.disputes for all to authenticated
  using (public.is_admin() or opened_by = auth.uid() or brand_user_id = auth.uid() or exists (
    select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid()
  ))
  with check (public.is_admin() or opened_by = auth.uid());

drop policy if exists merge_admin on public.creator_merge_reviews;
create policy merge_admin on public.creator_merge_reviews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists ai_runs_admin on public.ai_runs;
create policy ai_runs_admin on public.ai_runs for select to authenticated using (public.is_admin());
create policy ai_runs_insert on public.ai_runs for insert to authenticated with check (true);

drop policy if exists system_events_admin on public.system_events;
create policy system_events_admin on public.system_events for select to authenticated using (public.is_admin());
create policy system_events_insert on public.system_events for insert to authenticated with check (public.is_admin());

drop policy if exists analytics_own on public.analytics_events;
create policy analytics_own on public.analytics_events for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
create policy analytics_insert on public.analytics_events for insert to authenticated with check (true);

drop policy if exists idempotency_own on public.idempotency_keys;
create policy idempotency_own on public.idempotency_keys for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Visible open campaigns for creator discovery
drop policy if exists campaigns_creator_visible on public.campaigns;
create policy campaigns_creator_visible on public.campaigns for select to authenticated
  using (
    user_id = auth.uid() or public.is_admin() or public.is_campaign_creator(id)
    or (creator_visible = true and lifecycle in ('creator_selection','negotiation','finalized'))
  );

grant execute on function public.brand_creator_search(text,text,text,text,integer,integer,numeric,integer,integer) to authenticated;
grant execute on function public.is_campaign_owner(text) to authenticated;
grant execute on function public.is_campaign_creator(text) to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
