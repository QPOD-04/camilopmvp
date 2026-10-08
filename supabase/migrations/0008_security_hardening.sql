-- Security hardening.
--
-- 1. Credits can only change through server-side functions. Account holders could
--    previously update their own balance directly.
-- 2. creator_duplicate_candidates() is admin-only. Any signed-in account could call it
--    and read creator contact emails.
-- 3. A creator profile is claimed only from the confirmed sign-in email, and
--    public.users.email can no longer be edited by the account holder.
-- 4. Creators can no longer approve their own work: applications, invitations,
--    submissions, reviews, negotiations, publications, delivery stamps and clipping
--    records each enforce who may change which field.

-- ---------------------------------------------------------------------------
-- 1. Credits
-- ---------------------------------------------------------------------------

drop policy if exists credits_own on public.credit_accounts;
drop policy if exists credits_read on public.credit_accounts;
drop policy if exists credits_admin_write on public.credit_accounts;
create policy credits_read on public.credit_accounts for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy credits_admin_write on public.credit_accounts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Transactions stay append-only. Only admins insert directly; everyone else goes
-- through the functions below.
drop policy if exists credit_tx_insert on public.credit_transactions;
drop policy if exists credit_tx_admin_insert on public.credit_transactions;
create policy credit_tx_admin_insert on public.credit_transactions for insert to authenticated
  with check (public.is_admin());

-- Mirrors rollCycle() in lib/credits/logic.ts: unused credits expire, then the plan
-- allowance is granted once, however many cycles were missed.
create or replace function public._roll_credit_cycle(p_account_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  acc public.credit_accounts;
begin
  select * into acc from public.credit_accounts where id = p_account_id for update;
  if not found or now() < acc.cycle_end then
    return;
  end if;
  if acc.balance > 0 then
    insert into public.credit_transactions (id, user_id, account_id, amount, balance_after, reason, note)
    values (gen_random_uuid()::text, acc.user_id, acc.id, -acc.balance, 0, 'cycle_reset_expire',
            'Unused credits expired at the end of the 30-day cycle. They do not roll over.');
  end if;
  insert into public.credit_transactions (id, user_id, account_id, amount, balance_after, reason, note)
  values (gen_random_uuid()::text, acc.user_id, acc.id, acc.allowance, acc.allowance, 'cycle_grant',
          'Monthly credit allowance granted. Previous unused credits were not included.');
  update public.credit_accounts
     set balance = acc.allowance,
         used_this_cycle = 0,
         cycle_start = now(),
         cycle_end = now() + interval '30 days',
         updated_at = now()
   where id = acc.id;
end;
$$;

revoke all on function public._roll_credit_cycle(text) from public, anon, authenticated;

create or replace function public.refresh_my_credits()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id text;
begin
  select id into account_id from public.credit_accounts where user_id = auth.uid();
  if account_id is not null then
    perform public._roll_credit_cycle(account_id);
  end if;
end;
$$;

-- Fallback for a brand whose account was not created by handle_new_user().
create or replace function public.ensure_my_credit_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  account_id text;
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'brand') then
    return;
  end if;
  if exists (select 1 from public.credit_accounts where user_id = auth.uid()) then
    return;
  end if;
  account_id := gen_random_uuid()::text;
  insert into public.credit_accounts (id, user_id, plan_id, balance, allowance, used_this_cycle, cycle_start, cycle_end)
  values (account_id, auth.uid(), 'free', 100, 100, 0, now(), now() + interval '30 days')
  on conflict (user_id) do nothing;
  if found then
    insert into public.credit_transactions (id, user_id, account_id, amount, balance_after, reason, note)
    values (gen_random_uuid()::text, auth.uid(), account_id, 100, 100, 'signup_grant', 'Opening allowance of 100 credits.');
  end if;
end;
$$;

-- The only way a brand spends credits. 10 matches CREDITS_PER_CREATOR in
-- lib/domain/constants.ts. A creator is charged once per campaign.
create or replace function public.spend_creator_activation(
  p_campaign_id text,
  p_creator_id text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cost constant integer := 10;
  acc public.credit_accounts;
  campaign_name text;
  creator_name text;
  next_balance integer;
begin
  select name into campaign_name from public.campaigns where id = p_campaign_id and user_id = auth.uid();
  if campaign_name is null then
    raise exception 'Campaign not found.';
  end if;
  select name into creator_name from public.creators where id = p_creator_id and status = 'active';
  if creator_name is null then
    raise exception 'Creator not found.';
  end if;

  select * into acc from public.credit_accounts where user_id = auth.uid() for update;
  if not found then
    raise exception 'Credit account is missing.';
  end if;
  perform public._roll_credit_cycle(acc.id);
  select * into acc from public.credit_accounts where id = acc.id;

  if exists (
    select 1 from public.credit_transactions
    where account_id = acc.id and campaign_id = p_campaign_id and creator_id = p_creator_id and reason = 'creator_activation'
  ) then
    return jsonb_build_object('charged', false, 'reason', 'already', 'balance', acc.balance);
  end if;
  if p_idempotency_key is not null and exists (
    select 1 from public.credit_transactions where idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('charged', false, 'reason', 'duplicate', 'balance', acc.balance);
  end if;
  if acc.balance < cost then
    raise exception 'Not enough credits to activate this creator.';
  end if;

  next_balance := acc.balance - cost;
  insert into public.credit_transactions (
    id, user_id, account_id, campaign_id, creator_id, amount, balance_after, reason, note, idempotency_key
  ) values (
    gen_random_uuid()::text, acc.user_id, acc.id, p_campaign_id, p_creator_id, -cost, next_balance,
    'creator_activation', 'Activated ' || creator_name || ' on ' || campaign_name || '.', p_idempotency_key
  );
  update public.credit_accounts
     set balance = next_balance,
         used_this_cycle = used_this_cycle + cost,
         updated_at = now()
   where id = acc.id;
  return jsonb_build_object('charged', true, 'cost', cost, 'balance', next_balance);
end;
$$;

revoke all on function public.refresh_my_credits() from public, anon;
revoke all on function public.ensure_my_credit_account() from public, anon;
revoke all on function public.spend_creator_activation(text, text, text) from public, anon;
grant execute on function public.refresh_my_credits() to authenticated;
grant execute on function public.ensure_my_credit_account() to authenticated;
grant execute on function public.spend_creator_activation(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Duplicate review is admin-only (it returns contact emails)
-- ---------------------------------------------------------------------------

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
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'creator_duplicate_candidates is restricted to admin accounts';
  end if;
  return query
  select
    a.id, b.id, a.name, b.name, a.handle, b.handle, ca.email, cb.email,
    case
      when lower(coalesce(ca.email, '')) <> '' and lower(ca.email) = lower(cb.email) then 'same email'
      when lower(a.handle) <> '' and lower(a.handle) = lower(b.handle) then 'same handle'
      else 'same name'
    end::text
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
end;
$$;

revoke all on function public.creator_duplicate_candidates() from public, anon;
grant execute on function public.creator_duplicate_candidates() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Creator profile claims
-- ---------------------------------------------------------------------------

-- The profile email mirrors the sign-in email. Only admins (or the service role,
-- which has no auth.uid()) may change it.
create or replace function public.users_freeze_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email and auth.uid() is not null and not public.is_admin() then
    raise exception 'email cannot be changed here';
  end if;
  return new;
end;
$$;

drop trigger if exists users_freeze_email_trigger on public.users;
create trigger users_freeze_email_trigger
  before update on public.users
  for each row execute function public.users_freeze_email();

-- Same behaviour as before, except the email comes from auth.users and must be
-- confirmed before it can claim an imported record.
create or replace function public.link_or_create_creator()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  user_email text;
  email_confirmed timestamptz;
  user_name text;
  user_role text;
  existing_id text;
  match_count integer := 0;
  new_id text;
  handle_value text;
begin
  select u.name, u.role, a.email, a.email_confirmed_at
    into user_name, user_role, user_email, email_confirmed
  from public.users u
  join auth.users a on a.id = u.id
  where u.id = auth.uid();

  if user_role is distinct from 'creator' then
    raise exception 'not a creator account';
  end if;

  select id into existing_id from public.creators where account_user_id = auth.uid();
  if existing_id is not null then
    update public.users set creator_link_status = 'linked' where id = auth.uid() and creator_link_status is distinct from 'linked';
    return jsonb_build_object('creator_id', existing_id, 'status', 'linked');
  end if;

  if email_confirmed is not null and coalesce(user_email, '') <> '' then
    select count(*) into match_count
    from public.creator_contacts ct
    join public.creators c on c.id = ct.creator_id
    where ct.email is not null
      and lower(ct.email) = lower(user_email)
      and c.account_user_id is null;
  end if;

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

-- ---------------------------------------------------------------------------
-- 4. Who may approve what
-- ---------------------------------------------------------------------------

-- Campaign access for creators: activated on the campaign, an accepted application,
-- or an open/accepted invitation. A pending application no longer opens briefs,
-- submissions and negotiation threads.
create or replace function public.is_campaign_creator(target text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.campaign_creators cc
    join public.creators c on c.id = cc.creator_id
    where cc.campaign_id = target and c.account_user_id = auth.uid() and cc.relationship = 'activated'
  ) or exists (
    select 1 from public.campaign_applications a
    where a.campaign_id = target and a.user_id = auth.uid() and a.status = 'accepted'
  ) or exists (
    select 1 from public.campaign_invitations i
    join public.creators c on c.id = i.creator_id
    where i.campaign_id = target and c.account_user_id = auth.uid() and i.status in ('invited', 'accepted')
  );
$$;

create or replace function public.is_clipping_job_owner(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.clipping_jobs where id = target and brand_user_id = auth.uid());
$$;
revoke all on function public.is_clipping_job_owner(uuid) from public, anon;
grant execute on function public.is_clipping_job_owner(uuid) to authenticated;

-- True for admins and for trusted server contexts (service role, SQL editor).
create or replace function public.is_trusted_writer()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is null or public.is_admin();
$$;
revoke all on function public.is_trusted_writer() from public, anon;
grant execute on function public.is_trusted_writer() to authenticated;

-- Campaign applications ------------------------------------------------------

drop policy if exists applications_access on public.campaign_applications;
drop policy if exists applications_read on public.campaign_applications;
drop policy if exists applications_insert on public.campaign_applications;
drop policy if exists applications_update on public.campaign_applications;
drop policy if exists applications_delete on public.campaign_applications;
create policy applications_read on public.campaign_applications for select to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.is_campaign_owner(campaign_id));
create policy applications_insert on public.campaign_applications for insert to authenticated
  with check (
    public.is_admin() or (
      user_id = auth.uid()
      and public.is_own_creator(creator_id)
      and status = 'applied'
      and exists (select 1 from public.campaigns c where c.id = campaign_id and c.creator_visible)
    )
  );
create policy applications_update on public.campaign_applications for update to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.is_campaign_owner(campaign_id))
  with check (public.is_admin() or user_id = auth.uid() or public.is_campaign_owner(campaign_id));
create policy applications_delete on public.campaign_applications for delete to authenticated
  using (public.is_admin());

create or replace function public.guard_campaign_application()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if new.campaign_id is distinct from old.campaign_id
     or new.creator_id is distinct from old.creator_id
     or new.user_id is distinct from old.user_id then
    raise exception 'An application cannot be moved to another campaign or creator.';
  end if;
  if public.is_campaign_owner(old.campaign_id) then
    if new.message is distinct from old.message
       or new.proposed_rate is distinct from old.proposed_rate
       or new.proposed_deliverables is distinct from old.proposed_deliverables then
      raise exception 'The brand cannot edit the creator''s application.';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status and not (old.status = 'applied' and new.status = 'withdrawn') then
    raise exception 'Only the brand can accept or reject an application.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_campaign_application_trigger on public.campaign_applications;
create trigger guard_campaign_application_trigger
  before update on public.campaign_applications
  for each row execute function public.guard_campaign_application();

-- Campaign invitations: the invited creator may accept or decline ---------------

drop policy if exists invitations_access on public.campaign_invitations;
drop policy if exists invitations_read on public.campaign_invitations;
drop policy if exists invitations_write on public.campaign_invitations;
drop policy if exists invitations_respond on public.campaign_invitations;
create policy invitations_read on public.campaign_invitations for select to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id) or public.is_own_creator(creator_id));
create policy invitations_write on public.campaign_invitations for all to authenticated
  using (public.is_admin() or public.is_campaign_owner(campaign_id))
  with check (public.is_admin() or public.is_campaign_owner(campaign_id));
create policy invitations_respond on public.campaign_invitations for update to authenticated
  using (public.is_own_creator(creator_id))
  with check (public.is_own_creator(creator_id));

create or replace function public.guard_campaign_invitation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() or public.is_campaign_owner(old.campaign_id) then
    return new;
  end if;
  if new.campaign_id is distinct from old.campaign_id
     or new.creator_id is distinct from old.creator_id
     or new.invited_by is distinct from old.invited_by
     or new.message is distinct from old.message then
    raise exception 'Only the brand can edit an invitation.';
  end if;
  if new.status is distinct from old.status
     and not (old.status = 'invited' and new.status in ('accepted', 'declined')) then
    raise exception 'An invitation can only be accepted or declined once.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_campaign_invitation_trigger on public.campaign_invitations;
create trigger guard_campaign_invitation_trigger
  before update on public.campaign_invitations
  for each row execute function public.guard_campaign_invitation();

-- Content submissions: creators submit, only the brand sets the outcome ---------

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
    new.status := 'pending';
    new.submitted_by := auth.uid();
    return new;
  end if;
  raise exception 'A submission cannot be changed after it is sent. Submit a new version.';
end;
$$;

drop trigger if exists guard_content_submission_trigger on public.content_submissions;
create trigger guard_content_submission_trigger
  before insert or update on public.content_submissions
  for each row execute function public.guard_content_submission();

drop policy if exists reviews_access on public.content_reviews;
create policy reviews_access on public.content_reviews for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.content_submissions s
      where s.id = submission_id and (public.is_campaign_owner(s.campaign_id) or public.is_campaign_creator(s.campaign_id))
    )
  )
  with check (
    public.is_admin() or (
      reviewer_id = auth.uid() and exists (
        select 1 from public.content_submissions s
        where s.id = submission_id and public.is_campaign_owner(s.campaign_id)
      )
    )
  );

-- Negotiations: either side talks, only the brand agrees ---------------------

create or replace function public.guard_negotiation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if public.is_campaign_owner(new.campaign_id) then
    if tg_op = 'UPDATE' and (new.campaign_id is distinct from old.campaign_id or new.creator_id is distinct from old.creator_id) then
      raise exception 'A negotiation cannot be moved to another campaign or creator.';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'open';
    new.finalized_terms := null;
    new.finalized_at := null;
    return new;
  end if;
  raise exception 'Only the brand can change the negotiation status.';
end;
$$;

drop trigger if exists guard_negotiation_trigger on public.negotiations;
create trigger guard_negotiation_trigger
  before insert or update on public.negotiations
  for each row execute function public.guard_negotiation();

-- Proposed terms are versioned: new rows only, attributed to whoever proposed them.
create or replace function public.guard_negotiation_terms()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.proposed_by := auth.uid();
    return new;
  end if;
  raise exception 'Proposed terms cannot be edited. Propose a new version.';
end;
$$;

drop trigger if exists guard_negotiation_terms_trigger on public.negotiation_terms;
create trigger guard_negotiation_terms_trigger
  before insert or update or delete on public.negotiation_terms
  for each row execute function public.guard_negotiation_terms();

-- Publications: creators record a post, only the brand verifies it -------------

create or replace function public.guard_publication()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() or public.is_campaign_owner(new.campaign_id) then
    return new;
  end if;
  if not public.is_own_creator(new.creator_id) then
    raise exception 'You can only publish your own work.';
  end if;
  if tg_op = 'UPDATE' then
    if old.status = 'verified' then
      raise exception 'A verified publication can only be changed by the brand.';
    end if;
    if new.campaign_id is distinct from old.campaign_id or new.creator_id is distinct from old.creator_id then
      raise exception 'A publication cannot be moved to another campaign or creator.';
    end if;
  end if;
  if new.status = 'verified' then
    raise exception 'Only the brand can verify a publication.';
  end if;
  new.verified_at := null;
  new.verified_by := null;
  return new;
end;
$$;

drop trigger if exists guard_publication_trigger on public.publications;
create trigger guard_publication_trigger
  before insert or update on public.publications
  for each row execute function public.guard_publication();

-- Delivery stamps: approval and brief times belong to the brand ----------------

create or replace function public.guard_delivery_times()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() or public.is_campaign_owner(new.campaign_id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.brief_received_at is not null or new.script_approved_at is not null
       or new.raw_approved_at is not null or new.final_approved_at is not null then
      raise exception 'Only the brand can record brief and approval times.';
    end if;
    return new;
  end if;
  if new.campaign_id is distinct from old.campaign_id
     or new.creator_id is distinct from old.creator_id
     or new.brief_received_at is distinct from old.brief_received_at
     or new.script_approved_at is distinct from old.script_approved_at
     or new.raw_approved_at is distinct from old.raw_approved_at
     or new.final_approved_at is distinct from old.final_approved_at then
    raise exception 'Only the brand can record brief and approval times.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_delivery_times_trigger on public.creator_delivery_times;
create trigger guard_delivery_times_trigger
  before insert or update on public.creator_delivery_times
  for each row execute function public.guard_delivery_times();

-- Clipping: the job owner approves applications and clips --------------------

create or replace function public.guard_clipping_application()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if public.is_clipping_job_owner(new.job_id) then
    if tg_op = 'UPDATE' and (
      new.job_id is distinct from old.job_id
      or new.creator_id is distinct from old.creator_id
      or new.user_id is distinct from old.user_id
      or new.message is distinct from old.message
    ) then
      raise exception 'The brand can only decide on a clipping application.';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() or not public.is_own_creator(new.creator_id) then
      raise exception 'You can only apply as yourself.';
    end if;
    new.status := 'applied';
    return new;
  end if;
  if new.job_id is distinct from old.job_id
     or new.creator_id is distinct from old.creator_id
     or new.user_id is distinct from old.user_id then
    raise exception 'An application cannot be moved to another job or creator.';
  end if;
  if new.status is distinct from old.status and not (old.status = 'applied' and new.status = 'withdrawn') then
    raise exception 'Only the brand can approve or reject a clipping application.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_clipping_application_trigger on public.clipping_applications;
create trigger guard_clipping_application_trigger
  before insert or update on public.clipping_applications
  for each row execute function public.guard_clipping_application();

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
    new.status := 'pending';
    return new;
  end if;
  raise exception 'A clip cannot be changed after it is sent. Submit a new version.';
end;
$$;

drop trigger if exists guard_clipping_submission_trigger on public.clipping_submissions;
create trigger guard_clipping_submission_trigger
  before insert or update on public.clipping_submissions
  for each row execute function public.guard_clipping_submission();

drop policy if exists clipping_reviews_access on public.clipping_reviews;
create policy clipping_reviews_access on public.clipping_reviews for all to authenticated
  using (public.is_admin() or reviewer_id = auth.uid() or exists (
    select 1 from public.clipping_submissions s
    join public.clipping_jobs j on j.id = s.job_id
    where s.id = submission_id and (j.brand_user_id = auth.uid() or exists (
      select 1 from public.creators c where c.id = s.creator_id and c.account_user_id = auth.uid()
    ))
  ))
  with check (
    public.is_admin() or (
      reviewer_id = auth.uid() and exists (
        select 1 from public.clipping_submissions s
        where s.id = submission_id and public.is_clipping_job_owner(s.job_id)
      )
    )
  );

-- Reliability stats: written by admins or by a brand that activated the creator.

drop policy if exists creator_reliability_select on public.creator_reliability;
drop policy if exists creator_reliability_write on public.creator_reliability;
drop policy if exists creator_reliability_update on public.creator_reliability;
create policy creator_reliability_select on public.creator_reliability for select to authenticated
  using (
    public.is_admin()
    or public.is_own_creator(creator_id)
    or exists (
      select 1 from public.campaign_creators cc
      join public.campaigns c on c.id = cc.campaign_id
      where cc.creator_id = creator_reliability.creator_id and c.user_id = auth.uid() and cc.relationship = 'activated'
    )
  );
create policy creator_reliability_write on public.creator_reliability for insert to authenticated
  with check (
    public.is_admin() or exists (
      select 1 from public.campaign_creators cc
      join public.campaigns c on c.id = cc.campaign_id
      where cc.creator_id = creator_reliability.creator_id and c.user_id = auth.uid() and cc.relationship = 'activated'
    )
  );
create policy creator_reliability_update on public.creator_reliability for update to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.campaign_creators cc
      join public.campaigns c on c.id = cc.campaign_id
      where cc.creator_id = creator_reliability.creator_id and c.user_id = auth.uid() and cc.relationship = 'activated'
    )
  )
  with check (
    public.is_admin() or exists (
      select 1 from public.campaign_creators cc
      join public.campaigns c on c.id = cc.campaign_id
      where cc.creator_id = creator_reliability.creator_id and c.user_id = auth.uid() and cc.relationship = 'activated'
    )
  );

-- Negotiation messages: authors post only into threads they belong to.
drop policy if exists negotiation_messages_access on public.negotiation_messages;
create policy negotiation_messages_access on public.negotiation_messages for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.negotiations n
      where n.id = negotiation_id
        and (public.is_campaign_owner(n.campaign_id) or public.is_campaign_creator(n.campaign_id) or public.is_own_creator(n.creator_id))
    )
  )
  with check (
    public.is_admin() or (
      author_id = auth.uid() and exists (
        select 1 from public.negotiations n
        where n.id = negotiation_id
          and (public.is_campaign_owner(n.campaign_id) or public.is_own_creator(n.creator_id))
      )
    )
  );
