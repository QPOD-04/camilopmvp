-- Brand + creator product roles, onboarding state, and account linking.
-- Extends public.users and public.creators. Does not fork either table.

-- ---------------------------------------------------------------------------
-- users: creator role + onboarding state
-- ---------------------------------------------------------------------------

do $$
declare
  constraint_name text;
begin
  select conname into constraint_name
  from pg_constraint
  where conrelid = 'public.users'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%role%';
  if constraint_name is not null then
    execute format('alter table public.users drop constraint %I', constraint_name);
  end if;
end $$;

alter table public.users add constraint users_role_check
  check (role in ('brand', 'admin', 'creator'));

alter table public.users add column if not exists onboarding_status text not null default 'not_started';
alter table public.users add column if not exists onboarding_step integer not null default 1;
alter table public.users add column if not exists onboarding_completed_at timestamptz;
alter table public.users add column if not exists onboarding_draft jsonb not null default '{}'::jsonb;
alter table public.users add column if not exists settings jsonb not null default '{}'::jsonb;
alter table public.users add column if not exists creator_link_status text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_onboarding_status_check') then
    alter table public.users add constraint users_onboarding_status_check
      check (onboarding_status in ('not_started', 'in_progress', 'completed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_creator_link_status_check') then
    alter table public.users add constraint users_creator_link_status_check
      check (creator_link_status is null or creator_link_status in ('linked', 'created', 'ambiguous', 'pending'));
  end if;
end $$;

update public.users
set
  onboarding_status = 'completed',
  onboarding_completed_at = coalesce(onboarding_completed_at, created_at)
where onboarding_complete = true
  and onboarding_status is distinct from 'completed';

create or replace function public.users_sync_onboarding()
returns trigger
language plpgsql
as $$
begin
  if new.onboarding_complete and new.onboarding_status is distinct from 'completed' then
    new.onboarding_status := 'completed';
  end if;
  if new.onboarding_status = 'completed' then
    new.onboarding_complete := true;
    if new.onboarding_completed_at is null then
      new.onboarding_completed_at := now();
    end if;
  else
    new.onboarding_complete := false;
    new.onboarding_completed_at := null;
  end if;
  if new.onboarding_step < 1 then
    new.onboarding_step := 1;
  end if;
  return new;
end;
$$;

drop trigger if exists users_sync_onboarding_trigger on public.users;
create trigger users_sync_onboarding_trigger
  before insert or update on public.users
  for each row execute function public.users_sync_onboarding();

-- Role is frozen for the account holder. Admins can change it. A brand account that
-- has not started onboarding may become creator once — Google OAuth inserts as brand
-- by default, then the signup intent upgrades the row. Nobody can assign admin.
create or replace function public.users_freeze_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is not distinct from old.role then
    return new;
  end if;
  if new.role = 'admin' and not public.is_admin() then
    raise exception 'role cannot be changed';
  end if;
  if public.is_admin() then
    return new;
  end if;
  if old.role = 'brand'
     and new.role = 'creator'
     and old.onboarding_status = 'not_started'
     and auth.uid() = new.id then
    return new;
  end if;
  raise exception 'role cannot be changed';
end;
$$;

drop trigger if exists users_freeze_role_trigger on public.users;
create trigger users_freeze_role_trigger
  before update on public.users
  for each row execute function public.users_freeze_role();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id text;
  assigned_role text;
  requested text;
begin
  requested := lower(coalesce(new.raw_user_meta_data->>'role', 'brand'));
  if requested = 'creator' then
    assigned_role := 'creator';
  else
    assigned_role := 'brand';
  end if;

  insert into public.users (id, name, email, company_name, role, onboarding_complete, onboarding_status, onboarding_step)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'company_name', ''),
    assigned_role,
    false,
    'not_started',
    1
  )
  on conflict (id) do nothing;

  if assigned_role = 'brand' then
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
  end if;

  return new;
end;
$$;

drop policy if exists users_insert_self on public.users;
drop policy if exists users_update_self on public.users;

create policy users_insert_self on public.users for insert to authenticated
  with check (id = auth.uid() and role in ('brand', 'creator'));
create policy users_update_self on public.users for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role in ('brand', 'creator')));

-- ---------------------------------------------------------------------------
-- brands: company onboarding fields
-- ---------------------------------------------------------------------------

alter table public.brands add column if not exists company_name text not null default '';
alter table public.brands add column if not exists industry text not null default '';
alter table public.brands add column if not exists company_size text not null default '';
alter table public.brands add column if not exists country text not null default '';
alter table public.brands add column if not exists city text not null default '';
alter table public.brands add column if not exists contact_name text not null default '';
alter table public.brands add column if not exists contact_role text not null default '';
alter table public.brands add column if not exists phone text not null default '';
alter table public.brands add column if not exists primary_objective text not null default '';
alter table public.brands add column if not exists products_services text not null default '';
alter table public.brands add column if not exists target_audience text not null default '';
alter table public.brands add column if not exists preferred_campaign_types text[] not null default '{}';

update public.brands b
set company_name = u.company_name
from public.users u
where b.user_id = u.id
  and b.company_name = ''
  and u.company_name <> '';

create or replace function public.is_brand_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role in ('brand', 'admin')
  );
$$;

drop policy if exists brands_own on public.brands;
create policy brands_own on public.brands for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check ((user_id = auth.uid() and public.is_brand_or_admin()) or public.is_admin());

drop policy if exists campaigns_own on public.campaigns;
create policy campaigns_own on public.campaigns for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check ((user_id = auth.uid() and public.is_brand_or_admin()) or public.is_admin());

-- ---------------------------------------------------------------------------
-- creators: link to an authenticated creator account
-- ---------------------------------------------------------------------------

alter table public.creators add column if not exists account_user_id uuid unique references public.users (id) on delete set null;

create index if not exists creators_account_user_idx on public.creators (account_user_id);

create or replace function public.is_own_creator(target_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.creators
    where id = target_id and account_user_id = auth.uid()
  );
$$;

create or replace function public.creators_freeze_account_user()
returns trigger
language plpgsql
as $$
begin
  if old.account_user_id is not null
     and new.account_user_id is distinct from old.account_user_id
     and not public.is_admin() then
    raise exception 'account_user_id cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists creators_freeze_account_user_trigger on public.creators;
create trigger creators_freeze_account_user_trigger
  before update on public.creators
  for each row execute function public.creators_freeze_account_user();

drop policy if exists creators_insert_linked on public.creators;
drop policy if exists creators_update_linked on public.creators;
create policy creators_insert_linked on public.creators for insert to authenticated
  with check (public.is_admin() or account_user_id = auth.uid());
create policy creators_update_linked on public.creators for update to authenticated
  using (public.is_admin() or account_user_id = auth.uid())
  with check (public.is_admin() or account_user_id = auth.uid());

drop policy if exists creator_platforms_write on public.creator_platforms;
create policy creator_platforms_write on public.creator_platforms for all to authenticated
  using (public.is_admin() or public.is_own_creator(creator_id))
  with check (public.is_admin() or public.is_own_creator(creator_id));

drop policy if exists creator_audience_write on public.creator_audience;
create policy creator_audience_write on public.creator_audience for all to authenticated
  using (public.is_admin() or public.is_own_creator(creator_id))
  with check (public.is_admin() or public.is_own_creator(creator_id));

drop policy if exists creator_rates_write on public.creator_rates;
create policy creator_rates_write on public.creator_rates for all to authenticated
  using (public.is_admin() or public.is_own_creator(creator_id))
  with check (public.is_admin() or public.is_own_creator(creator_id));

drop policy if exists creator_availability_write on public.creator_availability;
create policy creator_availability_write on public.creator_availability for all to authenticated
  using (public.is_admin() or public.is_own_creator(creator_id))
  with check (public.is_admin() or public.is_own_creator(creator_id));

-- Own contacts only. Internal notes, rating, blacklist stay admin-only.
drop policy if exists creator_contacts_admin on public.creator_contacts;
create policy creator_contacts_admin on public.creator_contacts for all to authenticated
  using (public.is_admin() or public.is_own_creator(creator_id))
  with check (public.is_admin() or public.is_own_creator(creator_id));

-- Safe claim: unique unclaimed contact email → link. Zero matches → create.
-- Two or more matches → do not merge and do not expose the rows.
create or replace function public.link_or_create_creator()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  user_email text;
  user_name text;
  user_role text;
  existing_id text;
  match_count integer;
  new_id text;
  handle_value text;
begin
  select email, name, role into user_email, user_name, user_role
  from public.users
  where id = auth.uid();

  if user_role is distinct from 'creator' then
    raise exception 'not a creator account';
  end if;

  select id into existing_id from public.creators where account_user_id = auth.uid();
  if existing_id is not null then
    update public.users set creator_link_status = 'linked' where id = auth.uid() and creator_link_status is distinct from 'linked';
    return jsonb_build_object('creator_id', existing_id, 'status', 'linked');
  end if;

  select count(*) into match_count
  from public.creator_contacts ct
  join public.creators c on c.id = ct.creator_id
  where ct.email is not null
    and lower(ct.email) = lower(user_email)
    and c.account_user_id is null;

  if match_count > 1 then
    update public.users set creator_link_status = 'ambiguous' where id = auth.uid();
    return jsonb_build_object('creator_id', null, 'status', 'ambiguous');
  end if;

  if match_count = 1 then
    select c.id into existing_id
    from public.creator_contacts ct
    join public.creators c on c.id = ct.creator_id
    where ct.email is not null
      and lower(ct.email) = lower(user_email)
      and c.account_user_id is null
    limit 1;
    update public.creators set account_user_id = auth.uid(), updated_at = now() where id = existing_id;
    update public.users set creator_link_status = 'linked' where id = auth.uid();
    return jsonb_build_object('creator_id', existing_id, 'status', 'linked');
  end if;

  new_id := 'cr_' || replace(gen_random_uuid()::text, '-', '');
  handle_value := 'pending-' || substr(replace(auth.uid()::text, '-', ''), 1, 12);
  insert into public.creators (id, name, handle, platform, status, account_user_id)
  values (new_id, coalesce(user_name, ''), handle_value, 'instagram', 'active', auth.uid());
  insert into public.creator_contacts (creator_id, email)
  values (new_id, user_email)
  on conflict (creator_id) do update set email = excluded.email, updated_at = now();
  update public.users set creator_link_status = 'created' where id = auth.uid();
  return jsonb_build_object('creator_id', new_id, 'status', 'created');
end;
$$;

grant execute on function public.is_own_creator(text) to authenticated;
grant execute on function public.is_brand_or_admin() to authenticated;
grant execute on function public.link_or_create_creator() to authenticated;
