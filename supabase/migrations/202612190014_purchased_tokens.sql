begin;

-- Token amounts use four ledger units per token. Paid-plan credits use plus:
-- and future checkout credits must use purchase:<unique payment receipt>.
lock table safari_private.token_ledger, safari_private.exchange_accounts in access exclusive mode;
alter table safari_private.exchange_accounts add column purchased_quarters bigint not null default 0
  check (purchased_quarters between 0 and balance_quarters);

-- Reconcile paid credits already in the ledger, including any that crossed a
-- previous monthly reset. Preserve the old ledger and record a balancing credit.
alter table safari_private.token_ledger disable trigger apply_token_entry;
do $$
declare
  wallet record;
  entry record;
  total bigint;
  paid bigint;
  restored bigint;
begin
  for wallet in select a.owner_id, a.balance_quarters from safari_private.exchange_accounts a
    where exists (select from safari_private.token_ledger l where l.owner_id = a.owner_id
      and (l.event_key like 'plus:%' or l.event_key like 'purchase:%'))
  loop
    total := 0;
    paid := 0;
    for entry in select event_key, delta_quarters from safari_private.token_ledger where owner_id = wallet.owner_id
      order by recorded_at, case when event_key like 'expire:%' then 0 when delta_quarters > 0 then 1 else 2 end, event_key
    loop
      if entry.event_key like 'expire:%' then
        total := paid;
      else
        total := total + entry.delta_quarters;
        if entry.delta_quarters > 0 and (entry.event_key like 'plus:%' or entry.event_key like 'purchase:%') then
          paid := paid + entry.delta_quarters;
        end if;
        paid := least(paid, total);
      end if;
    end loop;
    restored := total - wallet.balance_quarters;
    if restored < 0 then raise exception 'Inconsistent token history'; end if;
    if restored > 0 then
      insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
        values ('paid-carryover:' || wallet.owner_id, wallet.owner_id, restored);
    end if;
    update safari_private.exchange_accounts set purchased_quarters = paid, balance_quarters = total
      where owner_id = wallet.owner_id;
  end loop;
end;
$$;
alter table safari_private.token_ledger enable trigger apply_token_entry;

create or replace function safari_private.open_token_month(artist uuid)
returns void language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  period date := date_trunc('month', statement_timestamp())::date;
  wallet safari_private.exchange_accounts;
  expiring bigint;
begin
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist for update;
  if wallet.token_month > period then raise exception 'Please retry in the new month.'; end if;
  if wallet.token_month < period then
    update safari_private.exchange_accounts set token_month = period where owner_id = artist;
    expiring := wallet.balance_quarters - wallet.purchased_quarters;
    if expiring > 0 then
      insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
        values ('expire:' || artist || ':' || to_char(wallet.token_month, 'YYYYMM'), artist, -expiring);
    end if;
  end if;
end;
$$;

create or replace function safari_private.apply_token_entry()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paid_credit boolean := new.delta_quarters > 0 and
    (new.event_key like 'purchase:%' or new.event_key like 'plus:%');
begin
  insert into safari_private.exchange_accounts(owner_id) values (new.owner_id) on conflict do nothing;
  perform safari_private.open_token_month(new.owner_id);
  update safari_private.exchange_accounts set
    balance_quarters = balance_quarters + new.delta_quarters,
    purchased_quarters = case when paid_credit then purchased_quarters + new.delta_quarters
      else least(purchased_quarters, balance_quarters + new.delta_quarters) end
    where owner_id = new.owner_id;
  return new;
end;
$$;

commit;
