-- History, notifications, file access, admin invitations, and default privileges.
--
-- 1. History is append-only. Account holders cannot delete deal offers, messages,
--    reviews, submissions, briefs, activity logs, affiliate records or disputes, and
--    cannot rewrite messages or reviews. Activity, analytics and AI-run logs are stamped
--    with the real author instead of trusting the client.
-- 2. Notifications can be sent to the other side of a shared campaign or clipping job.
-- 3. Files attached to a submission can be opened by the people on that campaign or
--    job, and a submission can only attach files from the submitter's own folder.
-- 4. The admin-invitation tables and functions that existed only in the live database
--    are recorded here. Admin rights require a confirmed email, accepting an invitation
--    requires the invitation to still be pending, and account status, invitation and
--    onboarding-reset fields are no longer editable by the account holder.
-- 5. Logged-out visitors lose access to tables and internal functions, and new tables and
--    functions no longer grant it by default.

-- ---------------------------------------------------------------------------
-- 1. Append-only history
-- ---------------------------------------------------------------------------

-- A delete or update that comes from a cascade (trigger depth > 1), from an admin, or
-- from a trusted server context is allowed. Anything else on these tables is refused.
-- Brands and campaigns are included because deleting either would cascade away the
-- creators' submissions and history; campaigns are archived instead.
create or replace function public.forbid_user_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 or public.is_trusted_writer() then
    return old;
  end if;
  raise exception 'Records in % are kept as history and cannot be deleted.', tg_table_name;
end;
$$;

create or replace function public.forbid_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 or public.is_trusted_writer() then
    return new;
  end if;
  raise exception 'Records in % cannot be edited after they are sent.', tg_table_name;
end;
$$;

revoke all on function public.forbid_user_delete() from public, anon, authenticated;
revoke all on function public.forbid_user_update() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'brands', 'campaigns',
    'negotiations', 'negotiation_terms', 'negotiation_messages',
    'campaign_briefs', 'content_submissions', 'content_reviews', 'publications',
    'creator_delivery_times', 'campaign_events', 'campaign_metrics', 'campaign_invitations',
    'affiliate_campaigns', 'affiliate_links', 'affiliate_clicks', 'affiliate_conversions',
    'clipping_applications', 'clipping_submissions', 'clipping_reviews',
    'disputes', 'payouts', 'analytics_events', 'ai_runs', 'webhook_events'
  ] loop
    execute format(
      'create or replace trigger %I before delete on public.%I for each row execute function public.forbid_user_delete()',
      'forbid_delete_' || t, t
    );
  end loop;
  foreach t in array array['negotiation_messages', 'content_reviews', 'clipping_reviews', 'campaign_events'] loop
    execute format(
      'create or replace trigger %I before update on public.%I for each row execute function public.forbid_user_update()',
      'forbid_update_' || t, t
    );
  end loop;
end $$;

-- Logs record who actually wrote them.
create or replace function public.stamp_log_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actual_role text;
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  select role into actual_role from public.users where id = auth.uid();
  if tg_table_name = 'campaign_events' then
    new.actor_id := auth.uid();
    new.actor_role := actual_role;
  elsif tg_table_name = 'analytics_events' then
    new.user_id := auth.uid();
    new.role := actual_role;
  elsif tg_table_name = 'ai_runs' then
    new.actor_id := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.stamp_log_author() from public, anon, authenticated;

create or replace trigger stamp_campaign_events_author before insert on public.campaign_events
  for each row execute function public.stamp_log_author();
create or replace trigger stamp_analytics_events_author before insert on public.analytics_events
  for each row execute function public.stamp_log_author();
create or replace trigger stamp_ai_runs_author before insert on public.ai_runs
  for each row execute function public.stamp_log_author();

-- Campaign activity is written by the brand's own actions (or an admin).
alter policy campaign_events_write on public.campaign_events
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));

-- Webhook logs come from the server, never from a browser session.
alter policy webhook_events_insert on public.webhook_events
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. Notifications between the two sides of a campaign or clipping job
-- ---------------------------------------------------------------------------

create or replace function public.can_notify(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target = auth.uid()
    or public.is_admin()
    -- the caller owns a campaign the target takes part in
    or exists (
      select 1 from public.campaigns c
      where c.user_id = auth.uid() and (
        exists (select 1 from public.campaign_creators cc join public.creators cr on cr.id = cc.creator_id
                where cc.campaign_id = c.id and cr.account_user_id = target)
        or exists (select 1 from public.campaign_applications a where a.campaign_id = c.id and a.user_id = target)
        or exists (select 1 from public.campaign_invitations i join public.creators cr on cr.id = i.creator_id
                   where i.campaign_id = c.id and cr.account_user_id = target)
      )
    )
    -- the target owns a campaign the caller takes part in
    or exists (
      select 1 from public.campaigns c
      where c.user_id = target and (
        exists (select 1 from public.campaign_creators cc join public.creators cr on cr.id = cc.creator_id
                where cc.campaign_id = c.id and cr.account_user_id = auth.uid())
        or exists (select 1 from public.campaign_applications a where a.campaign_id = c.id and a.user_id = auth.uid())
        or exists (select 1 from public.campaign_invitations i join public.creators cr on cr.id = i.creator_id
                   where i.campaign_id = c.id and cr.account_user_id = auth.uid())
      )
    )
    -- clipping jobs, either direction
    or exists (
      select 1 from public.clipping_jobs j
      where (j.brand_user_id = auth.uid() and (
               exists (select 1 from public.clipping_applications ca where ca.job_id = j.id and ca.user_id = target)
               or exists (select 1 from public.clipping_submissions s join public.creators cr on cr.id = s.creator_id
                          where s.job_id = j.id and cr.account_user_id = target)))
         or (j.brand_user_id = target and (
               exists (select 1 from public.clipping_applications ca where ca.job_id = j.id and ca.user_id = auth.uid())
               or exists (select 1 from public.clipping_submissions s join public.creators cr on cr.id = s.creator_id
                          where s.job_id = j.id and cr.account_user_id = auth.uid())))
    );
$$;

revoke all on function public.can_notify(uuid) from public, anon;
grant execute on function public.can_notify(uuid) to authenticated;

-- Reading, marking read and deleting stay limited to the recipient. Creating a
-- notification is also allowed for the other side of a shared campaign or job.
alter policy notifications_own on public.notifications
  using (user_id = auth.uid() or public.is_admin())
  with check (public.can_notify(user_id));

-- ---------------------------------------------------------------------------
-- 3. Files attached to submissions
-- ---------------------------------------------------------------------------

create or replace function public.can_read_campaign_asset(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.content_submissions s
    where s.storage_path = object_name
      and (public.is_campaign_owner(s.campaign_id) or public.is_own_creator(s.creator_id))
  ) or exists (
    select 1 from public.clipping_submissions s
    where s.storage_path = object_name
      and (public.is_clipping_job_owner(s.job_id) or public.is_own_creator(s.creator_id))
  );
$$;

revoke all on function public.can_read_campaign_asset(text) from public, anon;
grant execute on function public.can_read_campaign_asset(text) to authenticated;

alter policy campaign_assets_read on storage.objects
  using (
    bucket_id = 'campaign-assets'
    and (
      public.is_admin()
      or split_part(name, '/', 1) = auth.uid()::text
      or public.can_read_campaign_asset(name)
    )
  );

-- Submissions may only point at files in the submitter's own folder, so attaching
-- another person's upload cannot be used to read it.
create or replace function public.guard_content_submission()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if public.is_campaign_owner(new.campaign_id) then
    if tg_op = 'UPDATE' and (
      new.campaign_id is distinct from old.campaign_id
      or new.creator_id is distinct from old.creator_id
      or new.stage is distinct from old.stage
      or new.version is distinct from old.version
      or new.text_body is distinct from old.text_body
      or new.storage_path is distinct from old.storage_path
      or new.submitted_by is distinct from old.submitted_by
    ) then
      raise exception 'The brand can only set the review outcome of a submission.';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not public.is_own_creator(new.creator_id) then
      raise exception 'You can only submit your own work.';
    end if;
    if new.storage_path is not null and split_part(new.storage_path, '/', 1) <> auth.uid()::text then
      raise exception 'Attach a file you uploaded yourself.';
    end if;
    new.status := 'pending';
    new.submitted_by := auth.uid();
    return new;
  end if;
  raise exception 'A submission cannot be changed after it is sent. Submit a new version.';
end;
$$;

create or replace function public.guard_clipping_submission()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if public.is_clipping_job_owner(new.job_id) then
    if tg_op = 'UPDATE' and (
      new.job_id is distinct from old.job_id
      or new.creator_id is distinct from old.creator_id
      or new.version is distinct from old.version
      or new.storage_path is distinct from old.storage_path
      or new.url is distinct from old.url
      or new.notes is distinct from old.notes
    ) then
      raise exception 'The brand can only set the review outcome of a clip.';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not public.is_own_creator(new.creator_id) then
      raise exception 'You can only submit your own clips.';
    end if;
    if new.storage_path is not null and split_part(new.storage_path, '/', 1) <> auth.uid()::text then
      raise exception 'Attach a file you uploaded yourself.';
    end if;
    new.status := 'pending';
    return new;
  end if;
  raise exception 'A clip cannot be changed after it is sent. Submit a new version.';
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Admin invitations (previously only in the live database) and account fields
-- ---------------------------------------------------------------------------

alter table public.users add column if not exists account_status text not null default 'active';
alter table public.users add column if not exists previous_role text;
alter table public.users add column if not exists invited_by uuid;
alter table public.users add column if not exists deactivated_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_account_status_check') then
    alter table public.users add constraint users_account_status_check
      check (account_status in ('active', 'invited', 'deactivated'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_previous_role_check') then
    alter table public.users add constraint users_previous_role_check
      check (previous_role is null or previous_role in ('brand', 'creator'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_invited_by_fkey') then
    alter table public.users add constraint users_invited_by_fkey
      foreign key (invited_by) references public.users (id) on delete set null;
  end if;
end $$;

create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null default '',
  invited_by uuid not null references public.users (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index if not exists admin_invitations_pending_email
  on public.admin_invitations (lower(email)) where status = 'pending';

-- Emails that become admin on first sign-up. Read only by database functions.
create table if not exists public.admin_bootstrap_emails (
  email text primary key
);

alter table public.admin_invitations enable row level security;
alter table public.admin_bootstrap_emails enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'admin_invitations' and policyname = 'admin_invitations_admin') then
    create policy admin_invitations_admin on public.admin_invitations for all to authenticated
      using (public.is_admin()) with check (public.is_admin());
  end if;
end $$;

-- An admin needs an active account and a confirmed email.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    join auth.users a on a.id = u.id
    where u.id = auth.uid()
      and u.role = 'admin'
      and u.account_status = 'active'
      and a.email_confirmed_at is not null
  );
$$;

-- Same behaviour as the live version: a pending invitation or a bootstrap email makes
-- the new account an admin (invited until accepted); everyone else is brand or creator.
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
  assigned_status text := 'active';
  invitee_name text;
  inviter uuid;
begin
  requested := lower(coalesce(new.raw_user_meta_data->>'role', 'brand'));
  if requested = 'creator' then
    assigned_role := 'creator';
  else
    assigned_role := 'brand';
  end if;

  select i.name, i.invited_by into invitee_name, inviter
  from public.admin_invitations i
  where i.status = 'pending' and lower(i.email) = lower(new.email)
  limit 1;

  if inviter is not null then
    assigned_role := 'admin';
    assigned_status := 'invited';
  elsif exists (select 1 from public.admin_bootstrap_emails b where lower(b.email) = lower(new.email)) then
    assigned_role := 'admin';
    assigned_status := 'active';
  end if;

  insert into public.users (
    id, name, email, company_name, role, onboarding_complete, onboarding_status, onboarding_step,
    account_status, invited_by
  ) values (
    new.id,
    coalesce(nullif(invitee_name, ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'company_name', ''),
    assigned_role,
    assigned_role = 'admin',
    case when assigned_role = 'admin' then 'completed' else 'not_started' end,
    1,
    assigned_status,
    inviter
  )
  on conflict (id) do nothing;

  if assigned_role = 'admin' and inviter is not null then
    update public.admin_invitations set user_id = new.id
    where status = 'pending' and lower(email) = lower(new.email);
  end if;

  if assigned_role = 'brand' then
    account_id := gen_random_uuid()::text;
    insert into public.credit_accounts (id, user_id, plan_id, balance, allowance, used_this_cycle, cycle_start, cycle_end)
    values (account_id, new.id, 'free', 100, 100, 0, now(), now() + interval '30 days')
    on conflict (user_id) do nothing;

    insert into public.credit_transactions (id, user_id, account_id, amount, balance_after, reason, note)
    select gen_random_uuid()::text, new.id, account.id, 100, 100, 'signup_grant', 'Opening allowance of 100 credits.'
    from public.credit_accounts account
    where account.user_id = new.id
      and not exists (
        select 1 from public.credit_transactions tx where tx.user_id = new.id and tx.reason = 'signup_grant'
      );
  end if;

  return new;
end;
$$;

-- Accepting needs a confirmed email and an invitation that is still pending, so a
-- cancelled invitation cannot be accepted later.
create or replace function public.accept_admin_invite()
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  updated public.users;
begin
  perform set_config('camilot.accepting_admin_invite', 'on', true);
  update public.users u
     set account_status = 'active',
         onboarding_complete = true,
         onboarding_status = 'completed'
   where u.id = auth.uid()
     and u.role = 'admin'
     and u.account_status = 'invited'
     and exists (select 1 from auth.users a where a.id = u.id and a.email_confirmed_at is not null)
     and exists (
       select 1 from public.admin_invitations i
       where i.status = 'pending' and lower(i.email) = lower(u.email)
     )
  returning u.* into updated;

  perform set_config('camilot.accepting_admin_invite', 'off', true);

  if updated.id is not null then
    update public.admin_invitations
       set status = 'accepted', accepted_at = now(), user_id = updated.id
     where status = 'pending' and lower(email) = lower(updated.email);
  else
    select * into updated from public.users where id = auth.uid();
  end if;

  return updated;
end;
$$;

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
  -- The live version checked current_user, which inside a SECURITY DEFINER trigger is
  -- always the function owner, so every role change passed. Trusted contexts are now
  -- identified by the session instead: no signed-in user (service role, SQL editor) or
  -- an admin.
  if public.is_trusted_writer() then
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

-- Fields an account holder must not set on their own row: email (used to claim
-- profiles), account status and invitation details (used for admin rights), and a
-- reset of onboarding back to the start (used to switch brand -> creator later).
create or replace function public.users_freeze_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  -- accept_admin_invite() sets this for its own update only.
  if coalesce(current_setting('camilot.accepting_admin_invite', true), '') = 'on' then
    return new;
  end if;
  if new.email is distinct from old.email then
    raise exception 'email cannot be changed here';
  end if;
  if new.account_status is distinct from old.account_status
     or new.invited_by is distinct from old.invited_by
     or new.previous_role is distinct from old.previous_role
     or new.deactivated_at is distinct from old.deactivated_at then
    raise exception 'account status cannot be changed here';
  end if;
  if new.onboarding_status = 'not_started' and old.onboarding_status is distinct from 'not_started' then
    raise exception 'onboarding cannot be reset';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Privileges
-- ---------------------------------------------------------------------------

-- Logged-out visitors use no table directly. Signed-in users never need TRUNCATE,
-- REFERENCES or TRIGGER (TRUNCATE in particular ignores row-level security).
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Functions: nothing for logged-out visitors except the affiliate click redirect.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.record_affiliate_click(text, text) to anon;
revoke execute on function public._roll_credit_cycle(text) from authenticated;

-- Keep it that way for tables and functions created later.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;
