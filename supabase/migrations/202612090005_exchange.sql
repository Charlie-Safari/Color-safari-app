begin;

-- Four units per token keep a 25% whole-book discount exact, even for odd page counts.
-- Only a trusted database operation can append a namespaced event, e.g. signup:<uuid>.
create table safari_private.token_ledger (
  event_key text primary key check (length(btrim(event_key)) between 1 and 255),
  owner_id uuid not null references auth.users(id) on delete cascade,
  delta_quarters integer not null check (delta_quarters <> 0),
  recorded_at timestamptz not null default now(),
  check (event_key not like 'signup:%' or
    (event_key = 'signup:' || owner_id::text and delta_quarters = 40))
);
create index token_ledger_owner on safari_private.token_ledger (owner_id, recorded_at);

create table safari_private.exchange_accounts (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  balance_quarters bigint not null default 0 check (balance_quarters >= 0),
  plan text not null default 'standard' check (plan in ('standard', 'explorer', 'cs-plus')),
  paid_until timestamptz,
  check ((plan = 'standard') = (paid_until is null))
);
alter table safari_private.token_ledger enable row level security;
alter table safari_private.exchange_accounts enable row level security;
revoke all on safari_private.token_ledger, safari_private.exchange_accounts
  from public, anon, authenticated, service_role;

-- AFTER INSERT runs only for accepted events. Concurrent debits serialize on the
-- same account row and an overdraft rolls back the entire event.
create function safari_private.apply_token_entry()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into safari_private.exchange_accounts(owner_id)
    values (new.owner_id) on conflict do nothing;
  update safari_private.exchange_accounts
    set balance_quarters = balance_quarters + new.delta_quarters where owner_id = new.owner_id;
  return new;
end;
$$;
create trigger apply_token_entry after insert on safari_private.token_ledger
  for each row execute function safari_private.apply_token_entry();

-- Use a compensating entry for corrections. Allow the account deletion cascade.
create function safari_private.keep_token_entry()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' and not exists (select from auth.users where id = old.owner_id) then
    return old;
  end if;
  raise exception 'Token entries are append-only.';
end;
$$;
create trigger keep_token_entry before update or delete on safari_private.token_ledger
  for each row execute function safari_private.keep_token_entry();

create function safari_private.grant_signup_tokens()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
    values ('signup:' || new.id::text, new.id, 40) on conflict (event_key) do nothing;
  return new;
end;
$$;
create trigger safari_signup_tokens after insert on auth.users
  for each row when (new.is_anonymous is not true)
  execute function safari_private.grant_signup_tokens();

-- Existing artists get the same one-time grant. The event key is shared with
-- the signup trigger so retries and a concurrent signup cannot double-credit.
insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
  select 'signup:' || id::text, id, 40 from auth.users where is_anonymous is not true
  on conflict (event_key) do nothing;

create function public.safari_exchange_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'balance_quarters', coalesce(a.balance_quarters, 0),
    'plan', case when a.paid_until > now() then a.plan else 'standard' end
  )
  from (select auth.uid() as id) u
  left join safari_private.exchange_accounts a on a.owner_id = u.id
  where u.id is not null;
$$;
revoke all on function safari_private.apply_token_entry(), safari_private.keep_token_entry(),
  safari_private.grant_signup_tokens(), public.safari_exchange_status()
  from public, anon, authenticated, service_role;
grant execute on function public.safari_exchange_status() to authenticated;
notify pgrst, 'reload schema';
commit;
