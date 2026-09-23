-- Cadence schema, row level security, and the signup trigger.
-- Run this in the Supabase SQL editor. The publishable key cannot execute DDL.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.plans (
  id text primary key,
  name text not null,
  monthly_credits integer not null,
  price_monthly numeric,
  currency text,
  billing_provider text,
  active boolean not null default true,
  description text not null default ''
);

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  company_name text not null default '',
  role text not null default 'brand' check (role in ('brand', 'admin')),
  created_at timestamptz not null default now(),
  onboarding_complete boolean not null default false
);

create table if not exists public.brands (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  website_url text not null default '',
  document_name text not null default '',
  document_text text not null default '',
  manual_description text not null default '',
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  brand_id text not null references public.brands (id) on delete cascade,
  name text not null,
  status text not null,
  mode text not null,
  primary_goal text not null default '',
  secondary_goals text[] not null default '{}',
  success_definition text not null default '',
  audience jsonb not null default '{}'::jsonb,
  currency text not null,
  budget numeric not null default 0,
  creator_count_mode text not null,
  requested_creator_count integer,
  timing jsonb not null default '{}'::jsonb,
  sourcing_requested_at timestamptz,
  sourcing_completed_at timestamptz,
  shortlist_approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_strategies (
  id text primary key,
  campaign_id text not null unique references public.campaigns (id) on delete cascade,
  provider text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.creators (
  id text primary key,
  name text not null,
  handle text not null,
  platform text not null,
  country text not null,
  city text not null default '',
  niche text not null,
  sub_niches text[] not null default '{}',
  tier text not null,
  languages text[] not null default '{}',
  content_formats text[] not null default '{}',
  creator_type text not null default '',
  previous_categories text[] not null default '{}',
  internal_notes text not null default '',
  status text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (handle, platform)
);

create table if not exists public.creator_metrics (
  creator_id text primary key references public.creators (id) on delete cascade,
  followers integer not null,
  average_views integer not null,
  engagement_rate numeric not null,
  audience_age text not null default '',
  audience_age_mix jsonb not null default '{}'::jsonb,
  audience_gender jsonb not null default '{}'::jsonb,
  audience_geography jsonb not null default '[]'::jsonb,
  average_video_duration_sec integer not null default 0,
  estimated_rate_min numeric,
  estimated_rate_max numeric,
  rate_currency text,
  last_verified_at date
);

create table if not exists public.creator_tags (
  creator_id text not null references public.creators (id) on delete cascade,
  tag text not null,
  primary key (creator_id, tag)
);

create table if not exists public.campaign_creators (
  id text primary key,
  campaign_id text not null references public.campaigns (id) on delete cascade,
  creator_id text not null references public.creators (id),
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

create table if not exists public.creator_shortlists (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  creator_id text not null references public.creators (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, creator_id)
);

create table if not exists public.credit_accounts (
  id text primary key,
  user_id uuid not null unique references public.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  balance integer not null check (balance >= 0),
  allowance integer not null,
  used_this_cycle integer not null default 0,
  cycle_start timestamptz not null,
  cycle_end timestamptz not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  account_id text not null references public.credit_accounts (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  creator_id text references public.creators (id) on delete set null,
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  reason text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.managed_requests (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  campaign_id text not null references public.campaigns (id) on delete cascade,
  name text not null,
  email text not null,
  budget numeric not null,
  currency text not null,
  creator_count integer not null,
  deadline date,
  requirements text not null default '',
  notes text not null default '',
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_notes (
  id text primary key,
  author_id uuid not null references public.users (id) on delete cascade,
  target_type text not null,
  target_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_intents (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  provider text,
  provider_ref text,
  amount numeric,
  currency text,
  status text,
  created_at timestamptz not null default now()
);

insert into public.plans (id, name, monthly_credits, price_monthly, currency, billing_provider, active, description)
values
  ('free', 'Free', 100, null, null, null, true, '100 credits every 30 days. One creator activation costs 10 credits. Unused credits expire.'),
  ('studio', 'Studio', 400, null, 'USD', null, false, 'Reserved plan shape for a future paid subscription. Billing is not connected.')
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id text;
begin
  insert into public.users (id, name, email, company_name, role, onboarding_complete)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'company_name', ''),
    'brand',
    false
  )
  on conflict (id) do nothing;

  account_id := gen_random_uuid()::text;
  insert into public.credit_accounts (
    id, user_id, plan_id, balance, allowance, used_this_cycle, cycle_start, cycle_end
  )
  values (account_id, new.id, 'free', 100, 100, 0, now(), now() + interval '30 days')
  on conflict (user_id) do nothing;

  insert into public.credit_transactions (id, user_id, account_id, amount, balance_after, reason, note)
  select gen_random_uuid()::text, new.id, account.id, 100, 100, 'signup_grant', 'Opening allowance of 100 credits.'
  from public.credit_accounts account
  where account.user_id = new.id
    and not exists (
      select 1 from public.credit_transactions tx
      where tx.user_id = new.id and tx.reason = 'signup_grant'
    );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.plans enable row level security;
alter table public.users enable row level security;
alter table public.brands enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_strategies enable row level security;
alter table public.creators enable row level security;
alter table public.creator_metrics enable row level security;
alter table public.creator_tags enable row level security;
alter table public.campaign_creators enable row level security;
alter table public.creator_shortlists enable row level security;
alter table public.credit_accounts enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.managed_requests enable row level security;
alter table public.admin_notes enable row level security;
alter table public.payment_intents enable row level security;

drop policy if exists plans_read on public.plans;
drop policy if exists users_read on public.users;
drop policy if exists users_insert_self on public.users;
drop policy if exists users_update_self on public.users;
drop policy if exists brands_own on public.brands;
drop policy if exists campaigns_own on public.campaigns;
drop policy if exists strategies_own on public.campaign_strategies;
drop policy if exists creators_read on public.creators;
drop policy if exists creators_write on public.creators;
drop policy if exists metrics_read on public.creator_metrics;
drop policy if exists metrics_write on public.creator_metrics;
drop policy if exists tags_read on public.creator_tags;
drop policy if exists tags_write on public.creator_tags;
drop policy if exists campaign_creators_own on public.campaign_creators;
drop policy if exists shortlists_own on public.creator_shortlists;
drop policy if exists credits_own on public.credit_accounts;
drop policy if exists credit_tx_read on public.credit_transactions;
drop policy if exists credit_tx_insert on public.credit_transactions;
drop policy if exists requests_own on public.managed_requests;
drop policy if exists notes_admin on public.admin_notes;
drop policy if exists payments_own on public.payment_intents;

create policy plans_read on public.plans for select to authenticated using (true);

create policy users_read on public.users for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy users_insert_self on public.users for insert to authenticated
  with check (id = auth.uid() and role = 'brand');
create policy users_update_self on public.users for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role = 'brand'));

create policy brands_own on public.brands for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy campaigns_own on public.campaigns for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy strategies_own on public.campaign_strategies for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()
    )
  )
  with check (
    public.is_admin() or exists (
      select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()
    )
  );

create policy creators_read on public.creators for select to authenticated using (true);
create policy creators_write on public.creators for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy metrics_read on public.creator_metrics for select to authenticated using (true);
create policy metrics_write on public.creator_metrics for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy tags_read on public.creator_tags for select to authenticated using (true);
create policy tags_write on public.creator_tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy campaign_creators_own on public.campaign_creators for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()
    )
  )
  with check (
    public.is_admin() or exists (
      select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()
    )
  );

create policy shortlists_own on public.creator_shortlists for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy credits_own on public.credit_accounts for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy credit_tx_read on public.credit_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy credit_tx_insert on public.credit_transactions for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());

create policy requests_own on public.managed_requests for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy notes_admin on public.admin_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payments_own on public.payment_intents for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on all tables in schema public from anon, public;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Demo admin. Email is confirmed so the known demo password can sign in.
do $$
declare
  admin_id uuid := 'a0000000-0000-4000-8000-000000000001';
begin
  if not exists (select 1 from auth.users where email = 'admin@cadence.test') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      admin_id,
      'authenticated',
      'authenticated',
      'admin@cadence.test',
      extensions.crypt('Cadence-Admin-2026', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Cadence Admin","company_name":"Cadence"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(),
      admin_id,
      jsonb_build_object('sub', admin_id::text, 'email', 'admin@cadence.test'),
      'email',
      admin_id::text,
      now(),
      now(),
      now()
    );
  end if;
  update public.users
  set role = 'admin', onboarding_complete = true, name = 'Cadence Admin', company_name = 'Cadence'
  where email = 'admin@cadence.test';
end $$;
