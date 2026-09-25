-- Storage, manual analytics, reliability, webhooks, merge helpers, brand deactivation.

alter table public.brands add column if not exists deactivated_at timestamptz;

create table if not exists public.campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text references public.creators (id) on delete set null,
  platform text not null default '',
  impressions bigint,
  reach bigint,
  views bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  saves bigint,
  clicks bigint,
  conversions bigint,
  spend numeric,
  revenue numeric,
  source text not null default 'manual',
  recorded_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists campaign_metrics_campaign_idx on public.campaign_metrics (campaign_id, created_at desc);

create table if not exists public.creator_reliability (
  creator_id text primary key references public.creators (id) on delete cascade,
  accepted_campaigns integer not null default 0,
  completed_campaigns integer not null default 0,
  withdrawn_campaigns integer not null default 0,
  missed_deadlines integer not null default 0,
  revision_count integer not null default 0,
  avg_creator_hours numeric,
  approval_success_rate numeric,
  completion_rate numeric,
  computed_at timestamptz not null default now()
);

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_type text not null,
  idempotency_key text unique,
  signature_valid boolean,
  payload jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now()
);

alter table public.campaign_metrics enable row level security;
alter table public.creator_reliability enable row level security;
alter table public.webhook_events enable row level security;

drop policy if exists campaign_metrics_access on public.campaign_metrics;
create policy campaign_metrics_access on public.campaign_metrics for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_campaign_creator(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

drop policy if exists creator_reliability_admin on public.creator_reliability;
create policy creator_reliability_select on public.creator_reliability for select to authenticated
  using (public.is_admin() or exists (select 1 from public.creators c where c.id = creator_id and c.account_user_id = auth.uid()));
create policy creator_reliability_write on public.creator_reliability for insert to authenticated with check (true);
create policy creator_reliability_update on public.creator_reliability for update to authenticated using (true) with check (true);

drop policy if exists webhook_events_admin on public.webhook_events;
create policy webhook_events_admin on public.webhook_events for select to authenticated using (public.is_admin());
create policy webhook_events_insert on public.webhook_events for insert to authenticated with check (true);

-- Public campaign-assets bucket. Objects stay private; signed URLs are issued in app code.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campaign-assets',
  'campaign-assets',
  false,
  104857600,
  array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp','application/pdf','text/plain']
)
on conflict (id) do nothing;

drop policy if exists campaign_assets_read on storage.objects;
create policy campaign_assets_read on storage.objects for select to authenticated
  using (bucket_id = 'campaign-assets' and (public.is_admin() or split_part(name, '/', 1) = auth.uid()::text));

drop policy if exists campaign_assets_write on storage.objects;
create policy campaign_assets_write on storage.objects for insert to authenticated
  with check (bucket_id = 'campaign-assets' and split_part(name, '/', 1) = auth.uid()::text);

drop policy if exists campaign_assets_update on storage.objects;
create policy campaign_assets_update on storage.objects for update to authenticated
  using (bucket_id = 'campaign-assets' and split_part(name, '/', 1) = auth.uid()::text);

create or replace function public.creator_duplicate_candidates()
returns table (
  left_id text,
  right_id text,
  left_name text,
  right_name text,
  left_handle text,
  right_handle text,
  left_email text,
  right_email text,
  reason text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id, b.id, a.name, b.name, a.handle, b.handle, ca.email, cb.email,
    case
      when lower(coalesce(ca.email, '')) <> '' and lower(ca.email) = lower(cb.email) then 'same email'
      when lower(a.handle) <> '' and lower(a.handle) = lower(b.handle) then 'same handle'
      else 'same name'
    end as reason
  from public.creators a
  join public.creators b on a.id < b.id
  left join public.creator_contacts ca on ca.creator_id = a.id
  left join public.creator_contacts cb on cb.creator_id = b.id
  where a.status = 'active' and b.status = 'active'
    and (
      (lower(coalesce(ca.email, '')) <> '' and lower(ca.email) = lower(cb.email))
      or (lower(coalesce(a.handle, '')) <> '' and lower(a.handle) = lower(b.handle) and a.platform = b.platform)
      or (lower(a.name) = lower(b.name) and lower(coalesce(a.country, '')) = lower(coalesce(b.country, '')) and a.name <> '')
    )
  order by a.name
  limit 40;
$$;

create or replace function public.merge_creator_records(p_canonical text, p_duplicate text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  moved integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can merge creator records.';
  end if;
  if p_canonical = p_duplicate then
    raise exception 'Choose two different records.';
  end if;
  if not exists (select 1 from public.creators where id = p_canonical) then
    raise exception 'Canonical creator not found.';
  end if;
  if not exists (select 1 from public.creators where id = p_duplicate) then
    raise exception 'Duplicate creator not found.';
  end if;

  update public.campaign_creators d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.campaign_creators c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  get diagnostics moved = row_count;
  delete from public.campaign_creators where creator_id = p_duplicate;

  update public.campaign_applications d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.campaign_applications c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  delete from public.campaign_applications where creator_id = p_duplicate;

  update public.campaign_invitations d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.campaign_invitations c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  delete from public.campaign_invitations where creator_id = p_duplicate;

  update public.negotiations d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.negotiations c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  delete from public.negotiations where creator_id = p_duplicate;

  update public.campaign_briefs set creator_id = p_canonical where creator_id = p_duplicate;
  update public.content_submissions set creator_id = p_canonical where creator_id = p_duplicate;
  update public.publications d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.publications c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical and c.platform = d.platform
     );
  delete from public.publications where creator_id = p_duplicate;
  update public.creator_delivery_times d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.creator_delivery_times c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  delete from public.creator_delivery_times where creator_id = p_duplicate;

  update public.affiliate_links d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.affiliate_links c
       where c.campaign_id = d.campaign_id and c.creator_id = p_canonical
     );
  delete from public.affiliate_links where creator_id = p_duplicate;

  update public.clipping_applications d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.clipping_applications c
       where c.job_id = d.job_id and c.creator_id = p_canonical
     );
  delete from public.clipping_applications where creator_id = p_duplicate;
  update public.clipping_submissions set creator_id = p_canonical where creator_id = p_duplicate;
  update public.payouts set creator_id = p_canonical where creator_id = p_duplicate;
  update public.disputes set creator_id = p_canonical where creator_id = p_duplicate;
  update public.credit_transactions set creator_id = p_canonical where creator_id = p_duplicate;
  update public.campaign_metrics set creator_id = p_canonical where creator_id = p_duplicate;

  update public.creator_platforms d
     set creator_id = p_canonical
   where d.creator_id = p_duplicate
     and not exists (
       select 1 from public.creator_platforms c
       where c.creator_id = p_canonical and c.platform = d.platform
     );
  delete from public.creator_platforms where creator_id = p_duplicate;

  insert into public.creator_performance (
    creator_id, campaign_id, campaign_category, campaign_objective, content_type,
    views, reach, engagement, likes, comments, shares, saves, clicks, conversions, revenue,
    creator_execution_hours, brand_waiting_hours, revisions, published_at, repeat_selection
  )
  select
    p_canonical, campaign_id, campaign_category, campaign_objective, content_type,
    views, reach, engagement, likes, comments, shares, saves, clicks, conversions, revenue,
    creator_execution_hours, brand_waiting_hours, revisions, published_at, repeat_selection
  from public.creator_performance
  where creator_id = p_duplicate
    and not exists (
      select 1 from public.creator_performance c
      where c.creator_id = p_canonical
        and c.campaign_id is not distinct from public.creator_performance.campaign_id
        and c.content_type is not distinct from public.creator_performance.content_type
    );
  delete from public.creator_performance where creator_id = p_duplicate;

  if not exists (select 1 from public.creator_contacts where creator_id = p_canonical) then
    update public.creator_contacts set creator_id = p_canonical where creator_id = p_duplicate;
  end if;
  delete from public.creator_contacts where creator_id = p_duplicate;

  if not exists (select 1 from public.creator_internal where creator_id = p_canonical) then
    update public.creator_internal set creator_id = p_canonical where creator_id = p_duplicate;
  else
    update public.creator_internal c
       set internal_notes = trim(both from concat_ws(e'\n\n', c.internal_notes, d.internal_notes))
      from public.creator_internal d
     where c.creator_id = p_canonical and d.creator_id = p_duplicate;
  end if;
  delete from public.creator_internal where creator_id = p_duplicate;

  update public.creators
     set status = 'archived',
         account_user_id = case
           when account_user_id is not null and not exists (
             select 1 from public.creators x where x.id = p_canonical and x.account_user_id is not null
           ) then account_user_id
           else account_user_id
         end
   where id = p_duplicate;

  update public.creators a
     set account_user_id = coalesce(a.account_user_id, d.account_user_id)
    from public.creators d
   where a.id = p_canonical and d.id = p_duplicate;

  update public.creators set account_user_id = null, status = 'archived' where id = p_duplicate;

  insert into public.analytics_events (user_id, role, name, entity_type, entity_id, metadata)
  values (auth.uid(), 'admin', 'creator_merged', 'creator', p_canonical, jsonb_build_object('duplicate', p_duplicate, 'moved', moved));

  return jsonb_build_object('canonical', p_canonical, 'duplicate', p_duplicate, 'moved_campaign_links', moved);
end;
$$;

create or replace function public.record_affiliate_click(p_code text, p_key text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  link public.affiliate_links;
  dest text;
  key text;
begin
  select * into link from public.affiliate_links where code = p_code;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  select destination_url into dest from public.affiliate_campaigns where campaign_id = link.campaign_id;
  key := coalesce(nullif(p_key, ''), 'click-' || p_code || '-' || gen_random_uuid()::text);
  begin
    insert into public.affiliate_clicks (link_id, idempotency_key) values (link.id, key);
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'duplicate', true, 'destination', coalesce(dest, ''));
  end;
  insert into public.analytics_events (name, entity_type, entity_id, metadata)
  values ('affiliate_click', 'affiliate_link', link.id::text, jsonb_build_object('campaignId', link.campaign_id));
  return jsonb_build_object('ok', true, 'duplicate', false, 'destination', coalesce(dest, ''));
end;
$$;

grant execute on function public.creator_duplicate_candidates() to authenticated;
grant execute on function public.merge_creator_records(text, text) to authenticated;
grant execute on function public.record_affiliate_click(text, text) to anon, authenticated;

grant select, insert, update, delete on public.campaign_metrics to authenticated;
grant select, insert, update, delete on public.creator_reliability to authenticated;
grant select, insert on public.webhook_events to authenticated;
