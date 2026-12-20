-- Disposable local database only. Apply all migrations first.
-- Synthetic codes exercise the same RPC and wallet as the app.
begin;
set local timezone = 'Pacific/Honolulu';
select set_config('test.first_artist', gen_random_uuid()::text, true);
select set_config('test.second_artist', gen_random_uuid()::text, true);
select set_config('test.third_artist', gen_random_uuid()::text, true);
select set_config('test.fourth_artist', gen_random_uuid()::text, true);
select set_config('test.guesser', gen_random_uuid()::text, true);
select set_config('test.guest', gen_random_uuid()::text, true);
insert into auth.users (id, is_anonymous) values
  (current_setting('test.first_artist')::uuid, false),
  (current_setting('test.second_artist')::uuid, false),
  (current_setting('test.third_artist')::uuid, false),
  (current_setting('test.fourth_artist')::uuid, false),
  (current_setting('test.guesser')::uuid, false),
  (current_setting('test.guest')::uuid, true);

insert into safari_private.wild_cards(code_hash, tokens, royal_coins, max_uses, message)
select pg_catalog.sha256(convert_to(lower(btrim(code)), 'UTF8')), tokens, coins, cap, note
from (values
  ('testorchid', 100, 10, null, null),
  ('testtulip', 10000, 1000, 2, 'private'),
  ('testbloom', 100000000, 100000000, 3, null),
  ('testiris', 100, 10, 50, 'share')
) as candidates(code, tokens, coins, cap, note);

-- A redemption is the first wallet activity of a new UTC month.
update safari_private.exchange_accounts
  set token_month = date_trunc('month', now() at time zone 'UTC')::date - 1, royal_coins = 3
  where owner_id = current_setting('test.first_artist')::uuid;
do $$
begin
  assert not has_function_privilege('anon', 'public.safari_redeem_wild_card(text)', 'execute');
  assert not has_table_privilege('authenticated', 'safari_private.wild_cards', 'select,insert,update,delete');
end;
$$;

set local role authenticated;
do $$
declare
  receipt jsonb;
  wheel jsonb;
  guest_refused boolean := false;
begin
  perform set_config('request.jwt.claim.sub', current_setting('test.guest'), true);
  begin
    perform public.safari_redeem_wild_card('testorchid');
  exception when raise_exception or insufficient_privilege then
    guest_refused := true;
  end;
  assert guest_refused, 'Guest redemption should be refused';

  perform set_config('request.jwt.claim.sub', current_setting('test.first_artist'), true);
  receipt := public.safari_redeem_wild_card('  TeStOrChId  ');
  assert receipt @> '{"status":"claimed","tokens":100,"royal_coins":10,"remaining":null}'::jsonb;
  assert public.safari_redeem_wild_card('TESTORCHID')->>'status' = 'already_claimed';
  assert public.safari_exchange_status() @> '{"balance_quarters":400,"royal_coins":13,"monthly_winnings":0,"spin_reward":null}'::jsonb;
  receipt := public.safari_redeem_wild_card('testtulip');
  assert receipt @> '{"status":"claimed","remaining":1,"message":"private","tokens":10000,"royal_coins":1000}'::jsonb;
  assert public.safari_redeem_wild_card('TESTTULIP')->>'status' = 'already_claimed';
  assert public.safari_exchange_status() @> '{"balance_quarters":40400,"royal_coins":1013}'::jsonb;

  wheel := public.safari_spin_wheel();
  receipt := public.safari_redeem_wild_card('testbloom');
  assert receipt @> '{"status":"claimed","remaining":2,"tokens":100000000,"royal_coins":100000000}'::jsonb;
  assert public.safari_redeem_wild_card('testbloom')->>'status' = 'already_claimed';
  -- Neither the spin nor its monthly cap changes on redemption.
  assert public.safari_spin_wheel() = wheel || jsonb_build_object(
    'balance_quarters', (wheel->>'balance_quarters')::bigint + 400000000, 'royal_coins', (wheel->>'royal_coins')::integer + 100000000);

  perform set_config('request.jwt.claim.sub', current_setting('test.second_artist'), true);
  assert public.safari_redeem_wild_card('testorchid')->>'status' = 'claimed';
  assert public.safari_redeem_wild_card('testtulip') @> '{"status":"claimed","remaining":0}'::jsonb;
  assert public.safari_redeem_wild_card('testbloom') @> '{"status":"claimed","remaining":1}'::jsonb;
  assert public.safari_exchange_status() @> '{"balance_quarters":400040440,"royal_coins":100001010}'::jsonb;

  perform set_config('request.jwt.claim.sub', current_setting('test.third_artist'), true);
  assert public.safari_redeem_wild_card('testtulip')->>'status' = 'expired';
  assert public.safari_redeem_wild_card('testbloom') @> '{"status":"claimed","remaining":0}'::jsonb;
  assert public.safari_exchange_status() @> '{"balance_quarters":400000040,"royal_coins":100000000}'::jsonb;

  perform set_config('request.jwt.claim.sub', current_setting('test.guesser'), true);
  for i in 1..10 loop
    receipt := public.safari_redeem_wild_card('testunknown');
    assert receipt->>'status' = 'invalid' or (i = 10 and receipt->>'status' = 'rate_limited');
  end loop;
  assert public.safari_redeem_wild_card('testiris')->>'status' = 'rate_limited';
  assert public.safari_exchange_status() @> '{"balance_quarters":40,"royal_coins":0}'::jsonb;
end;
$$;
reset role;

-- Account removal cannot reopen a sold-out code. Even a large regular
-- balance expires at rollover. Royal Coins and the original claim persist.
delete from auth.users where id = current_setting('test.second_artist')::uuid;
update safari_private.exchange_accounts
  set token_month = date_trunc('month', now() at time zone 'UTC')::date - 1
  where owner_id = current_setting('test.third_artist')::uuid;
set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claim.sub', current_setting('test.third_artist'), true);
  assert public.safari_exchange_status() @> '{"balance_quarters":0,"royal_coins":100000000}'::jsonb;
  assert public.safari_redeem_wild_card('testbloom')->>'status' <> 'claimed';
  perform set_config('request.jwt.claim.sub', current_setting('test.fourth_artist'), true);
  assert public.safari_redeem_wild_card('testbloom')->>'status' = 'expired';
  assert public.safari_redeem_wild_card('testtulip')->>'status' = 'expired';
  assert public.safari_redeem_wild_card('testiris') @> '{"status":"claimed","remaining":49,"message":"share"}'::jsonb;
  assert public.safari_exchange_status() @> '{"balance_quarters":440,"royal_coins":10}'::jsonb;
end;
$$;
reset role;
do $$
begin
  assert (select uses = 3 from safari_private.wild_cards where code_hash = pg_catalog.sha256(convert_to('testbloom', 'UTF8')));
  assert (select uses = 2 from safari_private.wild_cards where code_hash = pg_catalog.sha256(convert_to('testtulip', 'UTF8')));
  assert not exists (select from safari_private.token_ledger where owner_id = current_setting('test.guest')::uuid);
end;
$$;
rollback;
