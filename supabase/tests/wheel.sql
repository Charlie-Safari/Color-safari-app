-- Disposable database only. Apply all migrations first.
begin;
set local timezone = 'Pacific/Honolulu';
select set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
select set_config('test.guest', gen_random_uuid()::text, true);
select set_config('test.other_artist', gen_random_uuid()::text, true);
insert into auth.users (id, is_anonymous) values
  (auth.uid(), false), (current_setting('test.guest')::uuid, true),
  (current_setting('test.other_artist')::uuid, false);

do $$
declare
  artist uuid := auth.uid();
  other_artist uuid := current_setting('test.other_artist')::uuid;
  previous date := date_trunc('month', now() at time zone 'UTC')::date - 1;
  state jsonb;
begin
  assert not has_function_privilege('anon', 'public.safari_spin_wheel()', 'execute');
  assert not has_function_privilege('authenticated','safari_private.wheel_status(boolean)','execute');
  assert not has_function_privilege('authenticated','safari_private.open_token_month(uuid)','execute');
  -- Expire on the first read or credit. A debit cannot consume last month's balance.
  update safari_private.exchange_accounts set token_month = previous, royal_coins = 3
    where owner_id in (artist, other_artist);
  begin
    insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
      values ('late-debit:' || artist, artist, -4);
    raise exception 'Unexpected rollover';
  exception when check_violation then null;
  end;
  state := public.safari_exchange_status();
  assert state @> '{"royal_coins":3,"balance_quarters":0,"monthly_winnings":0,"spin_limit":5,"spin_reward":null}'::jsonb;
  assert (state->>'next_spin_at')::timestamptz at time zone 'UTC' =
    date_trunc('week', now() at time zone 'UTC') + interval '7 days';
  assert (state->>'expires_at')::timestamptz at time zone 'UTC' =
    date_trunc('month', now() at time zone 'UTC') + interval '1 month';
  insert into safari_private.token_ledger(event_key, owner_id, delta_quarters)
    values ('new-credit:' || other_artist, other_artist, 5);
  assert (select balance_quarters = 5 and royal_coins = 3 from safari_private.exchange_accounts where owner_id = other_artist);
  update safari_private.exchange_accounts set plan = 'cs-plus', paid_until = now() + interval '1 day' where owner_id = artist;
end;
$$;

set local role authenticated;
do $$
declare
  spin jsonb := public.safari_spin_wheel();
  award integer := (spin->>'spin_reward')::integer;
begin
  assert award between 1 and 5;
  assert (spin->>'monthly_winnings')::int = award;
  assert (spin->>'balance_quarters')::int = award * 4;
  assert spin->>'plan'='cs-plus';
  assert (spin->>'royal_spin_reward')::int in (0,1,2,4,5);
  assert (spin->>'royal_coins')::int = 3 + (spin->>'royal_spin_reward')::int;
  assert spin = public.safari_spin_wheel();
  assert spin = public.safari_exchange_status();
  perform set_config('request.jwt.claim.sub', current_setting('test.other_artist'), true);
  assert public.safari_exchange_status() @> '{"balance_quarters":5,"spin_reward":null}'::jsonb;
  perform set_config('request.jwt.claim.sub', current_setting('test.guest'), true);
  begin
    perform public.safari_spin_wheel();
    raise exception 'Guest credited';
  exception when raise_exception then
    assert sqlerrm = 'A registered account is required.';
  end;
end;
$$;
reset role;
rollback;
