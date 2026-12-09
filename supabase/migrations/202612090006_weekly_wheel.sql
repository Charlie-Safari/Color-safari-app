begin;

-- Royal Coins and page ownership outlive the regular-token month.
alter table safari_private.exchange_accounts
  add column royal_coins integer not null default 0 check (royal_coins >= 0),
  add column token_month date not null default date_trunc('month', now() at time zone 'UTC')::date;
update safari_private.exchange_accounts a set token_month = (
  select date_trunc('month', max(recorded_at) at time zone 'UTC')::date
  from safari_private.token_ledger where owner_id = a.owner_id
) where exists (select from safari_private.token_ledger where owner_id = a.owner_id);

-- Serialize reads, credits and spends. Post one balancing debit on first
-- use in a new month, even if the artist has been away for several months.
create function safari_private.open_token_month(artist uuid)
returns void language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  period date := date_trunc('month', statement_timestamp())::date;
  wallet safari_private.exchange_accounts;
begin
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist for update;
  if wallet.token_month > period then raise exception 'Please retry in the new month.'; end if;
  if wallet.token_month < period then
    update safari_private.exchange_accounts set token_month = period where owner_id = artist;
    if wallet.balance_quarters > 0 then
      insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
      values ('expire:' || artist || ':' || to_char(wallet.token_month, 'YYYYMM'), artist, -wallet.balance_quarters);
    end if;
  end if;
end;
$$;

create or replace function safari_private.apply_token_entry()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into safari_private.exchange_accounts(owner_id) values (new.owner_id) on conflict do nothing;
  perform safari_private.open_token_month(new.owner_id);
  update safari_private.exchange_accounts set balance_quarters = balance_quarters + new.delta_quarters
    where owner_id = new.owner_id;
  return new;
end;
$$;

create function safari_private.wheel_status(spin boolean)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  artist uuid := auth.uid();
  stamp timestamptz := statement_timestamp();
  monday date := date_trunc('week', stamp)::date;
  first_day date := date_trunc('month', stamp)::date;
  expiry date := (first_day + interval '1 month')::date;
  spin_key text := 'wheel:' || artist || ':' || to_char(monday, 'YYYYMMDD');
  wallet safari_private.exchange_accounts;
  reward integer;
  winnings integer;
  prize_time timestamptz;
  ceiling integer;
  roll integer;
begin
  if not exists (select from auth.users where id = artist and is_anonymous is not true)
    then raise exception 'A registered account is required.'; end if;
  perform safari_private.open_token_month(artist);
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist;
  if wallet.paid_until is null or wallet.paid_until <= stamp then wallet.plan := 'standard'; end if;

  select delta_quarters / 4, recorded_at into reward, prize_time from safari_private.token_ledger where event_key = spin_key;
  select coalesce(sum(delta_quarters), 0) / 4 into winnings from safari_private.token_ledger
    where owner_id = artist and event_key like 'wheel:%' and recorded_at >= first_day and recorded_at < expiry;

  -- Reserve one token for each remaining Monday, including five-Monday months.
  ceiling := least(5, 20 - winnings - (expiry - 1 - monday) / 7
    + case when prize_time >= first_day then reward else 0 end);
  if spin and reward is null then
    loop
      roll := get_byte(extensions.gen_random_bytes(1), 0);
      exit when roll < 200;
    end loop;
    roll := roll % 100;
    reward := case when roll < 35 then 1 when roll < 65 then 2 when roll < 85 then 3 when roll < 95 then 4 else 5 end;
    if wallet.plan = 'cs-plus' then reward := 6 - reward; end if;
    reward := least(reward, ceiling);
    insert into safari_private.token_ledger(event_key, owner_id, delta_quarters, recorded_at)
      values (spin_key, artist, reward * 4, stamp);
    winnings := winnings + reward;
    wallet.balance_quarters := wallet.balance_quarters + reward * 4;
  end if;
  return jsonb_build_object(
    'balance_quarters', wallet.balance_quarters, 'royal_coins', wallet.royal_coins, 'plan', wallet.plan,
    'spin_reward', reward, 'spin_limit', greatest(1, ceiling), 'monthly_winnings', winnings,
    'next_spin_at', (monday + 7)::timestamptz, 'expires_at', expiry::timestamptz);
end;
$$;

create or replace function public.safari_exchange_status()
returns jsonb language sql volatile security definer set search_path = '' as $$
  select safari_private.wheel_status(false);
$$;
create function public.safari_spin_wheel()
returns jsonb language sql volatile security definer set search_path = '' as $$
  select safari_private.wheel_status(true);
$$;
revoke all on function safari_private.open_token_month(uuid), safari_private.wheel_status(boolean),
  public.safari_spin_wheel() from public, anon, authenticated, service_role;
grant execute on function public.safari_spin_wheel() to authenticated;
notify pgrst, 'reload schema';
commit;
