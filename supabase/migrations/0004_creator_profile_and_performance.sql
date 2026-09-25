-- Creator profile, performance history and server-side creator search.
--
-- Extends the tables added in 0003 rather than adding a second creator system. Four things
-- change, each for a stated reason.
--
-- 1. Followers and subscribers stop sharing a column. creator_platforms.followers held a
--    YouTube subscriber count, which makes "sort by followers" mean two different things.
--    YouTube rows now use subscribers, other platforms keep followers, and a generated
--    audience_size gives a single comparable number for ranking without pretending the two
--    metrics are the same thing.
--
-- 2. creator_performance stops being one row per creator per campaign per content type. The
--    unique constraint forced every new report to overwrite the last one, so a creator's
--    first campaign result disappeared when the second arrived. Rows are now snapshots:
--    a reporting period and a snapshot timestamp identify them, and history accumulates.
--
-- 3. creator_deliverables records the production timeline so turnaround can be measured
--    without charging brand approval delays to the creator. Only the data model is added;
--    nothing here builds the campaign workflow that will populate it.
--
-- 4. admin_creator_search does search, filtering, sorting, paging and counting in one
--    statement. The previous implementation loaded every creator and every child row into
--    the Node process and filtered in JavaScript, which does not survive a real network.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Per-platform audience size
-- ---------------------------------------------------------------------------

alter table public.creator_platforms add column if not exists subscribers bigint;

-- Move YouTube counts into the column that describes them. Runs before the constraint below.
update public.creator_platforms
set subscribers = followers, followers = null
where platform = 'youtube' and followers is not null;

update public.creator_platforms
set followers = subscribers, subscribers = null
where platform <> 'youtube' and subscribers is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'creator_platforms_audience_column_check') then
    alter table public.creator_platforms add constraint creator_platforms_audience_column_check
      check (
        case when platform = 'youtube' then followers is null else subscribers is null end
      );
  end if;
end $$;

-- One comparable number for ranking and range filters. Stored so it can be indexed.
alter table public.creator_platforms
  add column if not exists audience_size bigint
  generated always as (coalesce(followers, subscribers)) stored;

create index if not exists creator_platforms_audience_idx
  on public.creator_platforms (audience_size desc nulls last);
create index if not exists creator_platforms_engagement_idx
  on public.creator_platforms (engagement_rate desc nulls last);
create index if not exists creator_platforms_views_idx
  on public.creator_platforms (average_views desc nulls last);
create index if not exists creator_platforms_channel_trgm_idx
  on public.creator_platforms using gin (lower(channel_name) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 2. Creator record: archive bookkeeping, niche, search indexes
-- ---------------------------------------------------------------------------

-- status already carries 'archived', so archiving needs no new state. These two columns only
-- record when and by whom, which a restore action and the admin log both want.
alter table public.creators add column if not exists archived_at timestamptz;
alter table public.creators add column if not exists archived_by uuid references public.users (id) on delete set null;

-- Filters and sorts named in the brief. Each one backs a control that exists in the UI;
-- nothing is indexed speculatively.
create index if not exists creators_status_idx on public.creators (status);
create index if not exists creators_verification_idx on public.creators (verification_status);
create index if not exists creators_primary_category_idx on public.creators (primary_category) where primary_category <> '';
create index if not exists creators_niche_idx on public.creators (niche) where niche <> '';
create index if not exists creators_creator_type_idx on public.creators (creator_type) where creator_type <> '';
create index if not exists creators_country_idx on public.creators (country) where country <> '';
create index if not exists creators_state_idx on public.creators (state) where state <> '';
create index if not exists creators_city_idx on public.creators (city) where city <> '';
create index if not exists creators_updated_idx on public.creators (updated_at desc);
create index if not exists creators_created_idx on public.creators (created_at desc);
create index if not exists creators_name_trgm_idx on public.creators using gin (lower(name) extensions.gin_trgm_ops);
create index if not exists creators_secondary_categories_idx on public.creators using gin (secondary_categories);
create index if not exists creators_languages_idx on public.creators using gin (languages);
create index if not exists creators_content_types_idx on public.creators using gin (content_types);

create index if not exists creator_audience_interests_idx on public.creator_audience using gin (interests);
create index if not exists creator_audience_countries_idx on public.creator_audience using gin (top_countries);
create index if not exists creator_audience_cities_idx on public.creator_audience using gin (top_cities);

create index if not exists creator_availability_turnaround_idx
  on public.creator_availability (turnaround_days) where turnaround_days is not null;
create index if not exists creator_rates_reel_idx
  on public.creator_rates (reel_rate) where reel_rate is not null;
create index if not exists creator_internal_blacklist_idx
  on public.creator_internal (blacklisted) where blacklisted;
create index if not exists creator_contacts_email_trgm_idx
  on public.creator_contacts using gin (lower(email) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 3. Performance history
-- ---------------------------------------------------------------------------

-- The unique key made every report an overwrite. A creator who ran two campaigns, or the
-- same campaign reported at two points in time, could only keep the most recent figures.
alter table public.creator_performance drop constraint if exists creator_performance_creator_id_campaign_id_content_type_key;

alter table public.creator_performance add column if not exists platform text;
alter table public.creator_performance add column if not exists impressions bigint;
alter table public.creator_performance add column if not exists spend numeric;
alter table public.creator_performance add column if not exists currency text not null default 'INR';
-- Which piece of content the row is about, and where it lives. Nullable: a row may describe
-- a whole campaign rather than a single post.
alter table public.creator_performance add column if not exists deliverable_id uuid;
alter table public.creator_performance add column if not exists content_title text;
alter table public.creator_performance add column if not exists content_url text;
-- The window the figures cover, and when they were captured. Two rows for the same content
-- with different snapshot times are two points in a history, not a conflict.
alter table public.creator_performance add column if not exists period_start date;
alter table public.creator_performance add column if not exists period_end date;
alter table public.creator_performance add column if not exists snapshot_at timestamptz not null default now();
alter table public.creator_performance add column if not exists snapshot_label text;
-- Where the numbers came from, so a manual entry is never mistaken for a platform figure.
alter table public.creator_performance add column if not exists source text not null default 'manual';
alter table public.creator_performance add column if not exists recorded_by uuid references public.users (id) on delete set null;
alter table public.creator_performance add column if not exists notes text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'creator_performance_platform_check') then
    alter table public.creator_performance add constraint creator_performance_platform_check
      check (platform is null or platform in ('instagram', 'youtube', 'tiktok'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'creator_performance_source_check') then
    alter table public.creator_performance add constraint creator_performance_source_check
      check (source in ('manual', 'platform_api', 'brand_reported', 'import'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'creator_performance_period_check') then
    alter table public.creator_performance add constraint creator_performance_period_check
      check (period_start is null or period_end is null or period_end >= period_start);
  end if;
end $$;

-- Cost efficiency is derived, never stored twice. A column is null unless both its inputs
-- exist, so the UI cannot show a CPM that was assembled from a missing spend.
alter table public.creator_performance drop column if exists cpm;
alter table public.creator_performance drop column if exists cpc;
alter table public.creator_performance drop column if exists cpa;
alter table public.creator_performance drop column if exists cpe;

alter table public.creator_performance
  add column cpm numeric generated always as (
    case
      when spend is null then null
      when coalesce(impressions, reach, views) is null then null
      when coalesce(impressions, reach, views) <= 0 then null
      else round(spend * 1000 / coalesce(impressions, reach, views)::numeric, 4)
    end
  ) stored;

alter table public.creator_performance
  add column cpc numeric generated always as (
    case when spend is null or clicks is null or clicks <= 0 then null
    else round(spend / clicks::numeric, 4) end
  ) stored;

alter table public.creator_performance
  add column cpa numeric generated always as (
    case when spend is null or conversions is null or conversions <= 0 then null
    else round(spend / conversions::numeric, 4) end
  ) stored;

alter table public.creator_performance
  add column cpe numeric generated always as (
    case when spend is null or engagement is null or engagement <= 0 then null
    else round(spend / engagement::numeric, 4) end
  ) stored;

create index if not exists creator_performance_published_idx
  on public.creator_performance (creator_id, published_at desc nulls last);
create index if not exists creator_performance_snapshot_idx
  on public.creator_performance (creator_id, snapshot_at desc);
create index if not exists creator_performance_platform_idx
  on public.creator_performance (creator_id, platform);
create index if not exists creator_performance_campaign_idx
  on public.creator_performance (campaign_id) where campaign_id is not null;

-- ---------------------------------------------------------------------------
-- 4. Deliverable timeline
-- ---------------------------------------------------------------------------

-- Turnaround has to distinguish the creator's own time from time spent waiting on the brand.
-- The creator-controlled timestamps are submissions; the brand-controlled ones are
-- approvals. Hours are derived from the pairs so no process can record a turnaround figure
-- that contradicts the timeline it came from.
--
-- This is the data model only. The campaign workflow that writes these rows is not part of
-- this change, so the table starts empty and every screen reading it says so.
create table if not exists public.creator_deliverables (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null references public.creators (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  platform text check (platform is null or platform in ('instagram', 'youtube', 'tiktok')),
  content_type text,
  title text,
  status text not null default 'briefed'
    check (status in ('briefed', 'script_submitted', 'script_approved', 'raw_submitted', 'raw_approved', 'final_submitted', 'final_approved', 'published', 'cancelled')),
  due_at timestamptz,

  -- Creator controlled.
  brief_received_at timestamptz,
  script_submitted_at timestamptz,
  raw_video_submitted_at timestamptz,
  final_video_submitted_at timestamptz,
  published_at timestamptz,

  -- Brand controlled.
  script_approved_at timestamptz,
  raw_video_approved_at timestamptz,
  final_video_approved_at timestamptz,

  revisions integer not null default 0,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Time the creator was responsible for: brief to script, then each approval to the next
  -- submission, then final approval to publication.
  creator_hours numeric generated always as (
    coalesce(extract(epoch from (script_submitted_at - brief_received_at)) / 3600, 0)
    + coalesce(extract(epoch from (raw_video_submitted_at - script_approved_at)) / 3600, 0)
    + coalesce(extract(epoch from (final_video_submitted_at - raw_video_approved_at)) / 3600, 0)
    + coalesce(extract(epoch from (published_at - final_video_approved_at)) / 3600, 0)
  ) stored,

  -- Time spent waiting for the brand. Never counted against the creator.
  brand_waiting_hours numeric generated always as (
    coalesce(extract(epoch from (script_approved_at - script_submitted_at)) / 3600, 0)
    + coalesce(extract(epoch from (raw_video_approved_at - raw_video_submitted_at)) / 3600, 0)
    + coalesce(extract(epoch from (final_video_approved_at - final_video_submitted_at)) / 3600, 0)
  ) stored
);

create index if not exists creator_deliverables_creator_idx on public.creator_deliverables (creator_id);
create index if not exists creator_deliverables_campaign_idx
  on public.creator_deliverables (campaign_id) where campaign_id is not null;
create index if not exists creator_deliverables_status_idx on public.creator_deliverables (status);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'creator_performance_deliverable_fkey'
  ) then
    alter table public.creator_performance
      add constraint creator_performance_deliverable_fkey
      foreign key (deliverable_id) references public.creator_deliverables (id) on delete set null;
  end if;
end $$;

alter table public.creator_deliverables enable row level security;
drop policy if exists creator_deliverables_read on public.creator_deliverables;
drop policy if exists creator_deliverables_write on public.creator_deliverables;
create policy creator_deliverables_read on public.creator_deliverables for select to authenticated using (true);
create policy creator_deliverables_write on public.creator_deliverables for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. Matching inputs view
-- ---------------------------------------------------------------------------

-- The future matching engine needs one row per creator with the signals it will score on.
-- A view keeps that shape available without copying the data into a second table that could
-- drift. Only non-sensitive fields appear: no email, phone, notes, rating or blacklist
-- reason, so this view is safe to read from brand-facing code later.
--
-- security_invoker so the view does not become a way around row level security.
drop view if exists public.creator_match_inputs;
create view public.creator_match_inputs with (security_invoker = true) as
select
  c.id as creator_id,
  c.creator_code,
  c.name,
  c.status,
  c.verification_status,
  c.country,
  c.state,
  c.city,
  c.primary_category,
  c.secondary_categories,
  c.niche,
  c.sub_niches,
  c.content_types,
  c.creator_type,
  c.languages,
  c.tier,
  p.platforms,
  p.followers,
  p.subscribers,
  p.audience_size,
  p.engagement_rate,
  p.average_views,
  aud.gender_female_pct as audience_female_pct,
  aud.gender_male_pct as audience_male_pct,
  aud.age_13_17_pct,
  aud.age_18_24_pct,
  aud.age_25_34_pct,
  aud.age_35_44_pct,
  aud.age_45_plus_pct,
  aud.top_countries as audience_countries,
  aud.top_states as audience_states,
  aud.top_cities as audience_cities,
  aud.interests as audience_interests,
  r.currency as rate_currency,
  r.reel_rate,
  r.post_rate,
  r.youtube_video_rate,
  r.bundle_rate,
  av.turnaround_days,
  av.available_for_brand_deals,
  av.available_for_affiliate,
  av.available_for_clipping,
  perf.campaigns_completed,
  perf.total_views,
  perf.avg_engagement_rate,
  perf.total_conversions,
  perf.total_revenue,
  perf.avg_creator_hours,
  perf.last_published_at
from public.creators c
left join lateral (
  select
    array_agg(distinct pl.platform) as platforms,
    max(pl.followers) as followers,
    max(pl.subscribers) as subscribers,
    max(pl.audience_size) as audience_size,
    avg(pl.engagement_rate) as engagement_rate,
    max(pl.average_views) as average_views
  from public.creator_platforms pl
  where pl.creator_id = c.id
) p on true
left join public.creator_audience aud on aud.creator_id = c.id
left join public.creator_rates r on r.creator_id = c.id
left join public.creator_availability av on av.creator_id = c.id
left join lateral (
  select
    count(distinct cp.campaign_id) as campaigns_completed,
    sum(cp.views) as total_views,
    avg(cp.engagement_rate_pct) as avg_engagement_rate,
    sum(cp.conversions) as total_conversions,
    sum(cp.revenue) as total_revenue,
    avg(cp.creator_execution_hours) as avg_creator_hours,
    max(cp.published_at) as last_published_at
  from (
    select
      cpf.campaign_id,
      cpf.views,
      cpf.conversions,
      cpf.revenue,
      cpf.creator_execution_hours,
      cpf.published_at,
      case
        when cpf.engagement is null then null
        when coalesce(cpf.impressions, cpf.reach, cpf.views) is null then null
        when coalesce(cpf.impressions, cpf.reach, cpf.views) <= 0 then null
        else cpf.engagement::numeric * 100 / coalesce(cpf.impressions, cpf.reach, cpf.views)::numeric
      end as engagement_rate_pct
    from public.creator_performance cpf
    where cpf.creator_id = c.id
  ) cp
) perf on true;

grant select on public.creator_match_inputs to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Server-side creator search
-- ---------------------------------------------------------------------------

-- One statement returns the page, the matching total and nothing else. Filters arrive as a
-- single jsonb object so adding a control does not change the function signature.
--
-- security invoker, so row level security applies with the caller's identity: the join to
-- creator_contacts returns nothing for a brand session. The explicit is_admin() guard is a
-- second lock on the same door, because this function can search by email.
create or replace function public.admin_creator_search(p_filters jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, extensions
as $fn$
declare
  v_sort text;
  v_order text;
  v_direction text;
  v_limit int;
  v_offset int;
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin_creator_search is restricted to admin accounts';
  end if;

  v_direction := case when lower(coalesce(p_filters->>'direction', 'asc')) = 'desc' then 'desc' else 'asc' end;
  v_limit := least(greatest(coalesce((p_filters->>'limit')::int, 25), 1), 200);
  v_offset := greatest(coalesce((p_filters->>'offset')::int, 0), 0);
  v_sort := coalesce(p_filters->>'sort', 'creator_code');

  -- Whitelist. An unrecognised value falls back to creator code rather than failing, and no
  -- caller-supplied text ever reaches the statement.
  v_order := case v_sort
    when 'name' then format('lower(b.name) %s nulls last', v_direction)
    when 'followers' then format('b.followers %s nulls last', v_direction)
    when 'subscribers' then format('b.subscribers %s nulls last', v_direction)
    when 'audience' then format('b.audience_size %s nulls last', v_direction)
    when 'engagement' then format('b.engagement_rate %s nulls last', v_direction)
    when 'views' then format('b.average_views %s nulls last', v_direction)
    when 'rate' then format('b.reel_rate %s nulls last', v_direction)
    when 'turnaround' then format('b.turnaround_days %s nulls last', v_direction)
    when 'added' then format('b.created_at %s', v_direction)
    when 'updated' then format('b.updated_at %s', v_direction)
    else format('b.creator_code %s', v_direction)
  end;

  execute format($q$
    with base as (
      select
        c.id,
        c.creator_code,
        c.name,
        c.status,
        c.verification_status,
        c.city,
        c.state,
        c.country,
        nullif(c.primary_category, '') as primary_category,
        c.secondary_categories,
        nullif(c.niche, '') as niche,
        nullif(c.creator_type, '') as creator_type,
        c.languages,
        c.content_types,
        c.is_demo,
        c.created_at,
        c.updated_at,
        c.archived_at,
        p.platforms,
        p.followers,
        p.subscribers,
        p.audience_size,
        p.engagement_rate,
        p.average_views,
        p.platform_rows,
        av.turnaround_days,
        av.available_for_brand_deals,
        av.available_for_affiliate,
        av.available_for_clipping,
        r.reel_rate,
        coalesce(r.currency, 'INR') as rate_currency,
        coalesce(ci.blacklisted, false) as blacklisted
      from public.creators c
      left join lateral (
        select
          array_agg(distinct pl.platform) as platforms,
          max(pl.followers) as followers,
          max(pl.subscribers) as subscribers,
          max(pl.audience_size) as audience_size,
          avg(pl.engagement_rate) as engagement_rate,
          max(pl.average_views) as average_views,
          jsonb_agg(
            jsonb_build_object(
              'platform', pl.platform,
              'channelName', pl.channel_name,
              'url', pl.url,
              'followers', pl.followers,
              'subscribers', pl.subscribers,
              'audienceSize', pl.audience_size,
              'averageViews', pl.average_views,
              'averageLikes', pl.average_likes,
              'engagementRate', pl.engagement_rate,
              'isPrimary', pl.is_primary
            )
            order by pl.is_primary desc, pl.platform
          ) as platform_rows
        from public.creator_platforms pl
        where pl.creator_id = c.id
      ) p on true
      left join public.creator_availability av on av.creator_id = c.id
      left join public.creator_rates r on r.creator_id = c.id
      left join public.creator_audience aud on aud.creator_id = c.id
      left join public.creator_internal ci on ci.creator_id = c.id
      where
        -- Search spans the creator record, every channel on it, and the admin-only contact
        -- row. Email is searchable here and nowhere a brand can reach.
        (
          nullif(btrim($1->>'search'), '') is null
          or lower(c.name) like '%%' || lower(btrim($1->>'search')) || '%%'
          or lower(c.creator_code) like '%%' || lower(btrim($1->>'search')) || '%%'
          or exists (
            select 1 from public.creator_platforms sp
            where sp.creator_id = c.id
              and (
                lower(sp.channel_name) like '%%' || lower(btrim($1->>'search')) || '%%'
                or lower(replace(sp.channel_name, '@', '')) like '%%' || lower(replace(btrim($1->>'search'), '@', '')) || '%%'
                or lower(sp.url) like '%%' || lower(btrim($1->>'search')) || '%%'
              )
          )
          or exists (
            select 1 from public.creator_contacts sc
            where sc.creator_id = c.id and lower(sc.email) like '%%' || lower(btrim($1->>'search')) || '%%'
          )
        )
        and ($1->>'status' is null or c.status = $1->>'status')
        and ($1->>'verification' is null or c.verification_status = $1->>'verification')
        and ($1->>'creatorType' is null or c.creator_type = $1->>'creatorType')
        and ($1->>'primaryCategory' is null or c.primary_category = $1->>'primaryCategory')
        and ($1->>'secondaryCategory' is null or c.secondary_categories @> array[$1->>'secondaryCategory'])
        and ($1->>'niche' is null or c.niche = $1->>'niche')
        and ($1->>'contentType' is null or c.content_types @> array[$1->>'contentType'])
        and ($1->>'country' is null or c.country = $1->>'country')
        and ($1->>'state' is null or c.state = $1->>'state')
        and ($1->>'city' is null or c.city = $1->>'city')
        and ($1->>'language' is null or c.languages @> array[$1->>'language'])
        and ($1->>'platform' is null or p.platforms @> array[$1->>'platform'])
        and ($1->>'audienceGender' is null or (
          case $1->>'audienceGender'
            when 'female' then coalesce(aud.gender_female_pct, 0) > 50
            when 'male' then coalesce(aud.gender_male_pct, 0) > 50
            else true
          end
        ))
        and ($1->>'ageGroup' is null or (
          case $1->>'ageGroup'
            when '13-17' then aud.age_13_17_pct is not null and aud.age_13_17_pct >= greatest(coalesce(aud.age_18_24_pct,0), coalesce(aud.age_25_34_pct,0), coalesce(aud.age_35_44_pct,0), coalesce(aud.age_45_plus_pct,0))
            when '18-24' then aud.age_18_24_pct is not null and aud.age_18_24_pct >= greatest(coalesce(aud.age_13_17_pct,0), coalesce(aud.age_25_34_pct,0), coalesce(aud.age_35_44_pct,0), coalesce(aud.age_45_plus_pct,0))
            when '25-34' then aud.age_25_34_pct is not null and aud.age_25_34_pct >= greatest(coalesce(aud.age_13_17_pct,0), coalesce(aud.age_18_24_pct,0), coalesce(aud.age_35_44_pct,0), coalesce(aud.age_45_plus_pct,0))
            when '35-44' then aud.age_35_44_pct is not null and aud.age_35_44_pct >= greatest(coalesce(aud.age_13_17_pct,0), coalesce(aud.age_18_24_pct,0), coalesce(aud.age_25_34_pct,0), coalesce(aud.age_45_plus_pct,0))
            when '45+' then aud.age_45_plus_pct is not null and aud.age_45_plus_pct >= greatest(coalesce(aud.age_13_17_pct,0), coalesce(aud.age_18_24_pct,0), coalesce(aud.age_25_34_pct,0), coalesce(aud.age_35_44_pct,0))
            else true
          end
        ))
        and ($1->>'audienceCountry' is null or aud.top_countries @> array[$1->>'audienceCountry'])
        and ($1->>'audienceCity' is null or aud.top_cities @> array[$1->>'audienceCity'])
        and ($1->>'audienceInterest' is null or aud.interests @> array[$1->>'audienceInterest'])
        and ($1->>'followersMin' is null or p.followers >= ($1->>'followersMin')::numeric)
        and ($1->>'followersMax' is null or p.followers <= ($1->>'followersMax')::numeric)
        and ($1->>'subscribersMin' is null or p.subscribers >= ($1->>'subscribersMin')::numeric)
        and ($1->>'subscribersMax' is null or p.subscribers <= ($1->>'subscribersMax')::numeric)
        and ($1->>'engagementMin' is null or p.engagement_rate >= ($1->>'engagementMin')::numeric)
        and ($1->>'engagementMax' is null or p.engagement_rate <= ($1->>'engagementMax')::numeric)
        and ($1->>'viewsMin' is null or p.average_views >= ($1->>'viewsMin')::numeric)
        and ($1->>'viewsMax' is null or p.average_views <= ($1->>'viewsMax')::numeric)
        and ($1->>'rateMin' is null or r.reel_rate >= ($1->>'rateMin')::numeric)
        and ($1->>'rateMax' is null or r.reel_rate <= ($1->>'rateMax')::numeric)
        and ($1->>'turnaroundMax' is null or av.turnaround_days <= ($1->>'turnaroundMax')::int)
        and ($1->>'brandDeals' is null or av.available_for_brand_deals = ($1->>'brandDeals')::boolean)
        and ($1->>'affiliate' is null or av.available_for_affiliate = ($1->>'affiliate')::boolean)
        and ($1->>'clipping' is null or av.available_for_clipping = ($1->>'clipping')::boolean)
        and ($1->>'blacklisted' is null or coalesce(ci.blacklisted, false) = ($1->>'blacklisted')::boolean)
    )
    select jsonb_build_object(
      'total', (select count(*) from base),
      'rows', coalesce((
        select jsonb_agg(to_jsonb(page) - '__rank' order by page.__rank)
        from (
          select b.*, row_number() over (order by %s, b.creator_code asc) as __rank
          from base b
          order by %s, b.creator_code asc
          limit %s offset %s
        ) page
      ), '[]'::jsonb)
    )
  $q$, v_order, v_order, v_limit, v_offset)
  into v_result
  using p_filters;

  return v_result;
end
$fn$;

comment on function public.admin_creator_search(jsonb) is
  'Admin creator database query: search, filters, sorting and paging resolved in one statement. Admin only.';

-- Distinct values behind the filter dropdowns. Kept separate from the page query so opening
-- the filter panel does not depend on the current result set.
create or replace function public.admin_creator_facets()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, extensions
as $fn$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin_creator_facets is restricted to admin accounts';
  end if;

  select jsonb_build_object(
    'statuses', (select coalesce(jsonb_agg(distinct status order by status), '[]'::jsonb) from public.creators where status <> ''),
    'verifications', (select coalesce(jsonb_agg(distinct verification_status order by verification_status), '[]'::jsonb) from public.creators where verification_status <> ''),
    'creatorTypes', (select coalesce(jsonb_agg(distinct creator_type order by creator_type), '[]'::jsonb) from public.creators where creator_type <> ''),
    'primaryCategories', (select coalesce(jsonb_agg(distinct primary_category order by primary_category), '[]'::jsonb) from public.creators where primary_category <> ''),
    'secondaryCategories', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(secondary_categories) as value from public.creators) s where value <> ''),
    'niches', (select coalesce(jsonb_agg(distinct niche order by niche), '[]'::jsonb) from public.creators where niche <> ''),
    'contentTypes', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(content_types) as value from public.creators) s where value <> ''),
    'countries', (select coalesce(jsonb_agg(distinct country order by country), '[]'::jsonb) from public.creators where country <> ''),
    'states', (select coalesce(jsonb_agg(distinct state order by state), '[]'::jsonb) from public.creators where state <> ''),
    'cities', (select coalesce(jsonb_agg(distinct city order by city), '[]'::jsonb) from public.creators where city <> ''),
    'languages', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(languages) as value from public.creators) s where value <> ''),
    'audienceCountries', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(top_countries) as value from public.creator_audience) s where value <> ''),
    'audienceCities', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(top_cities) as value from public.creator_audience) s where value <> ''),
    'audienceInterests', (select coalesce(jsonb_agg(distinct value order by value), '[]'::jsonb) from (select unnest(interests) as value from public.creator_audience) s where value <> ''),
    'platforms', (select coalesce(jsonb_agg(distinct platform order by platform), '[]'::jsonb) from public.creator_platforms)
  )
  into v_result;

  return v_result;
end
$fn$;

comment on function public.admin_creator_facets() is
  'Distinct filter values for the admin creator database. Admin only.';

revoke all on function public.admin_creator_search(jsonb) from public;
revoke all on function public.admin_creator_facets() from public;
grant execute on function public.admin_creator_search(jsonb) to authenticated;
grant execute on function public.admin_creator_facets() to authenticated;
