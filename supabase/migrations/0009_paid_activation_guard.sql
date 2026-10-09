-- A creator can only become "activated" on a campaign after the brand has paid for it.
--
-- Brands own their campaign_creators rows, so before this they could set
-- relationship = 'activated' directly and skip spend_creator_activation(). The trigger
-- below requires a matching creator_activation credit transaction for every row that
-- becomes activated, including a row moved to a different campaign or creator.
-- Admins and trusted server contexts (service role, SQL editor) are exempt.

create or replace function public.guard_campaign_creator_activation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_trusted_writer() then
    return new;
  end if;
  if new.relationship is distinct from 'activated' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and old.relationship = 'activated'
     and new.campaign_id is not distinct from old.campaign_id
     and new.creator_id is not distinct from old.creator_id then
    return new;
  end if;
  if not exists (
    select 1 from public.credit_transactions t
    where t.campaign_id = new.campaign_id
      and t.creator_id = new.creator_id
      and t.reason = 'creator_activation'
  ) then
    raise exception 'Activate creators through checkout. No credits were spent for this creator on this campaign.';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_campaign_creator_activation() from public, anon, authenticated;

create or replace trigger guard_campaign_creator_activation_trigger
  before insert or update on public.campaign_creators
  for each row execute function public.guard_campaign_creator_activation();
