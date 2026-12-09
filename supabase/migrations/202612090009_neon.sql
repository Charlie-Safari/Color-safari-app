begin;

-- One permanent entitlement per artist, regardless of payment currency.
create table safari_private.neon_purchases (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  bought_at timestamptz not null default statement_timestamp(),
  token_quarters integer not null,
  royal_coins integer not null,
  check ((token_quarters = 60 and royal_coins = 0) or
         (token_quarters = 0 and royal_coins = 1))
);

-- Each redemption is a single prepaid month. Record the gross price and both
-- grants separately so a net debit of nine coins cannot hide the ten-coin cost.
create table safari_private.plus_redemptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  royal_spent integer not null check (royal_spent = 10),
  royal_granted integer not null check (royal_granted = 1),
  token_quarters_granted integer not null check (token_quarters_granted = 600),
  unique (owner_id, starts_at)
);
alter table safari_private.neon_purchases enable row level security;
alter table safari_private.plus_redemptions enable row level security;
revoke all on safari_private.neon_purchases, safari_private.plus_redemptions
  from public, anon, authenticated, service_role;
-- Same append-only rule as the token ledger, including Auth account deletion.
create trigger keep_neon_receipt before update or delete on safari_private.neon_purchases
  for each row execute function safari_private.keep_token_entry();
create trigger keep_plus_receipt before update or delete on safari_private.plus_redemptions
  for each row execute function safari_private.keep_token_entry();

-- Both refresh and spin return the same entitlements with the wallet.
create function safari_private.exchange_snapshot(spin boolean)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  wallet jsonb := safari_private.wheel_status(spin);
begin
  return wallet || jsonb_build_object(
    'neon_owned', exists(select from safari_private.neon_purchases where owner_id = auth.uid()),
    'paid_until', (select paid_until from safari_private.exchange_accounts
      where owner_id = auth.uid() and paid_until > statement_timestamp())
  );
end;
$$;
create or replace function public.safari_exchange_status()
returns jsonb language sql volatile security definer set search_path = '' as $$
  select safari_private.exchange_snapshot(false);
$$;
create or replace function public.safari_spin_wheel()
returns jsonb language sql volatile security definer set search_path = '' as $$
  select safari_private.exchange_snapshot(true);
$$;

-- Check the intended artist even when the active session changes between opening
-- and confirming a purchase. Lock the same wallet as the wheel and token ledger
-- through commit and expire old tokens before testing affordability.
create function safari_private.purchase_wallet(p_owner uuid)
returns safari_private.exchange_accounts language plpgsql security definer set search_path = '' as $$
declare
  artist uuid := auth.uid();
  wallet safari_private.exchange_accounts;
begin
  if artist is null or artist is distinct from p_owner or not exists (
    select from auth.users where id = artist and is_anonymous is not true
  ) then raise exception 'Sign in to this artist account.'; end if;
  perform safari_private.open_token_month(artist);
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist;
  return wallet;
end;
$$;

create function public.safari_buy_neon(p_owner uuid, p_currency text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  wallet safari_private.exchange_accounts := safari_private.purchase_wallet(p_owner);
  outcome text;
begin
  if p_currency is null or p_currency not in ('tokens','royal') then
    raise exception 'Choose tokens or Royal Coins.';
  end if;
  if exists(select from safari_private.neon_purchases where owner_id = p_owner) then
    outcome := 'owned';
  elsif (p_currency = 'tokens' and wallet.balance_quarters < 60)
     or (p_currency = 'royal' and wallet.royal_coins < 1) then
    outcome := 'insufficient';
  else
    if p_currency = 'tokens' then
      insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
        values ('art:neon:' || p_owner,p_owner,-60);
    else
      update safari_private.exchange_accounts set royal_coins = royal_coins - 1
        where owner_id = p_owner;
    end if;
    insert into safari_private.neon_purchases(owner_id, token_quarters, royal_coins)
      values (p_owner, case when p_currency = 'tokens' then 60 else 0 end,
        case when p_currency = 'royal' then 1 else 0 end);
    outcome := 'purchased';
  end if;
  return jsonb_build_object('status', outcome, 'wallet', safari_private.exchange_snapshot(false));
end;
$$;

create function public.safari_redeem_plus(p_owner uuid)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  wallet safari_private.exchange_accounts := safari_private.purchase_wallet(p_owner);
  stamp timestamptz := statement_timestamp();
  receipt safari_private.plus_redemptions;
  outcome text;
begin
  -- A retry, a second device or a current paid plan cannot stack months or
  -- replace an active plan. Expired plans need another explicit redemption.
  if wallet.paid_until > stamp then
    outcome := 'owned';
  elsif wallet.royal_coins < 10 then
    outcome := 'insufficient';
  else
    insert into safari_private.plus_redemptions
      (owner_id, starts_at, ends_at, royal_spent, royal_granted, token_quarters_granted)
      values (p_owner, stamp, stamp + interval '1 month', 10, 1, 600) returning * into receipt;
    update safari_private.exchange_accounts
      set royal_coins = royal_coins - receipt.royal_spent + receipt.royal_granted,
          plan = 'cs-plus', paid_until = receipt.ends_at
      where owner_id = p_owner;
    insert into safari_private.token_ledger(event_key, owner_id, delta_quarters, recorded_at)
      values ('plus:' || receipt.id, p_owner, receipt.token_quarters_granted, stamp);
    outcome := 'purchased';
  end if;
  return jsonb_build_object('status', outcome, 'wallet', safari_private.exchange_snapshot(false));
end;
$$;

revoke all on function safari_private.exchange_snapshot(boolean), safari_private.purchase_wallet(uuid),
  public.safari_exchange_status(), public.safari_spin_wheel(), public.safari_buy_neon(uuid,text),
  public.safari_redeem_plus(uuid) from public, anon, authenticated, service_role;
grant execute on function public.safari_exchange_status(), public.safari_spin_wheel(),
  public.safari_buy_neon(uuid,text), public.safari_redeem_plus(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
