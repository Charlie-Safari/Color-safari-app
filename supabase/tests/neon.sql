-- Disposable database only. All artists and balances below roll back together.
begin;
set local timezone = 'Pacific/Honolulu';
select set_config('test.artist', gen_random_uuid()::text, true);
select set_config('test.second', gen_random_uuid()::text, true);
select set_config('test.expired', gen_random_uuid()::text, true);
select set_config('test.guest', gen_random_uuid()::text, true);
insert into auth.users(id,is_anonymous) values
  (current_setting('test.artist')::uuid,false), (current_setting('test.second')::uuid,false),
  (current_setting('test.expired')::uuid,false), (current_setting('test.guest')::uuid,true);

do $$
declare
  role_name text;
  fn text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(role_name,'safari_private.neon_purchases','select,insert,update,delete');
    assert not has_table_privilege(role_name,'safari_private.plus_redemptions','select,insert,update,delete');
    assert not has_function_privilege(role_name,'safari_private.exchange_snapshot(boolean)','execute');
    assert not has_function_privilege(role_name,'safari_private.purchase_wallet(uuid)','execute');
    foreach fn in array array['public.safari_buy_neon(uuid,text)','public.safari_redeem_plus(uuid)',
        'public.safari_exchange_status()','public.safari_spin_wheel()'] loop
      assert has_function_privilege(role_name,fn,'execute') = (role_name = 'authenticated');
    end loop;
  end loop;
end;
$$;
insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
  select 'test:' || id, id, 20 from auth.users
  where id in (current_setting('test.artist')::uuid,current_setting('test.expired')::uuid);
update safari_private.exchange_accounts set royal_coins = 10 where owner_id = current_setting('test.artist')::uuid;
update safari_private.exchange_accounts set royal_coins = 9 where owner_id = current_setting('test.second')::uuid;
update safari_private.exchange_accounts set royal_coins = 20, plan = 'cs-plus',
  paid_until = statement_timestamp() - interval '1 minute',
  token_month = date_trunc('month',now() at time zone 'UTC')::date - 1
  where owner_id = current_setting('test.expired')::uuid;

set local role authenticated;
do $$
declare
  artist uuid := current_setting('test.artist')::uuid;
  second uuid := current_setting('test.second')::uuid;
  expired uuid := current_setting('test.expired')::uuid;
  guest uuid := current_setting('test.guest')::uuid;
  wrong_owner uuid;
  wrong_currency text;
  result jsonb;
  wallet jsonb;
begin
  foreach wrong_owner in array array[guest,second,null::uuid] loop
    perform set_config('request.jwt.claim.sub',case when wrong_owner = guest then guest else artist end::text,true);
    begin
      perform public.safari_buy_neon(wrong_owner,'tokens');
      raise exception 'Wrong owner bought Neon';
    exception when raise_exception then assert sqlerrm = 'Sign in to this artist account.'; end;
    begin
      perform public.safari_redeem_plus(wrong_owner);
      raise exception 'Wrong owner redeemed CS+';
    exception when raise_exception then assert sqlerrm = 'Sign in to this artist account.'; end;
  end loop;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  foreach wrong_currency in array array['other',null::text] loop
    begin
      perform public.safari_buy_neon(artist,wrong_currency);
      raise exception 'Unexpected currency accepted';
    exception when raise_exception then assert sqlerrm = 'Choose tokens or Royal Coins.'; end;
  end loop;
  wallet := public.safari_exchange_status();
  assert wallet @> '{"neon_owned":false,"plan":"standard","paid_until":null,"balance_quarters":60,"royal_coins":10}';

  -- An enclosing transaction failure must preserve both balances and ownership.
  begin
    assert public.safari_buy_neon(artist,'royal')->>'status' = 'purchased';
    raise exception 'Simulated interruption';
  exception when raise_exception then assert sqlerrm = 'Simulated interruption'; end;
  assert public.safari_exchange_status() = wallet;
  begin
    assert public.safari_redeem_plus(artist)->>'status' = 'purchased';
    raise exception 'Simulated interruption';
  exception when raise_exception then assert sqlerrm = 'Simulated interruption'; end;
  assert public.safari_exchange_status() = wallet;

  result := public.safari_buy_neon(artist,'tokens');
  assert result @> '{"status":"purchased","wallet":{"neon_owned":true,"balance_quarters":0,"royal_coins":10}}';
  wallet := result->'wallet';
  assert public.safari_buy_neon(artist,'royal') = jsonb_build_object('status','owned','wallet',wallet);
  assert public.safari_buy_neon(artist,'tokens') = jsonb_build_object('status','owned','wallet',wallet);

  result := public.safari_redeem_plus(artist);
  assert result @> '{"status":"purchased","wallet":{"plan":"cs-plus","neon_owned":true,"balance_quarters":600,"royal_coins":1}}';
  wallet := result->'wallet';
  assert (wallet->>'paid_until')::timestamptz at time zone 'UTC' =
    (statement_timestamp() at time zone 'UTC') + interval '1 month';
  assert public.safari_redeem_plus(artist) = jsonb_build_object('status','owned','wallet',wallet);
  assert public.safari_exchange_status() = wallet;
  wallet := public.safari_spin_wheel();
  assert wallet @> '{"plan":"cs-plus","neon_owned":true}';
  assert (wallet->>'royal_coins')::integer = 1 + coalesce((wallet->>'royal_spin_reward')::integer, 0);
  assert wallet->>'paid_until' = result->'wallet'->>'paid_until';
  assert (wallet->>'balance_quarters')::integer = 600 + 4 * (wallet->>'spin_reward')::integer;
  assert public.safari_exchange_status() = wallet;

  -- Nine coins cannot pay using the pending bonus. The other artist's purchase
  -- has no effect on this wallet or on their right to choose a different currency.
  perform set_config('request.jwt.claim.sub',second::text,true);
  wallet := public.safari_exchange_status();
  assert wallet @> '{"neon_owned":false,"balance_quarters":40,"royal_coins":9,"paid_until":null}';
  assert public.safari_redeem_plus(second) = jsonb_build_object('status','insufficient','wallet',wallet);
  assert public.safari_buy_neon(second,'tokens') = jsonb_build_object('status','insufficient','wallet',wallet);
  result := public.safari_buy_neon(second,'royal');
  assert result @> '{"status":"purchased","wallet":{"neon_owned":true,"balance_quarters":40,"royal_coins":8}}';
  assert public.safari_buy_neon(second,'tokens') = jsonb_build_object('status','owned','wallet',result->'wallet');

  -- Last month's 15 tokens cannot fund Neon. An expired plan never renews on
  -- its own, even with sufficient coins. A fresh explicit purchase can succeed.
  perform set_config('request.jwt.claim.sub',expired::text,true);
  assert public.safari_buy_neon(expired,'tokens') @>
    '{"status":"insufficient","wallet":{"neon_owned":false,"balance_quarters":0,"royal_coins":20,"paid_until":null,"plan":"standard"}}';
  result := public.safari_redeem_plus(expired);
  assert result @> '{"status":"purchased","wallet":{"balance_quarters":600,"royal_coins":11,"plan":"cs-plus"}}';
  assert public.safari_redeem_plus(expired) = jsonb_build_object('status','owned','wallet',result->'wallet');
end;
$$;
reset role;

do $$
declare
  artist uuid := current_setting('test.artist')::uuid;
  second uuid := current_setting('test.second')::uuid;
  coins_after_spin integer := (select royal_coins from safari_private.exchange_accounts where owner_id = artist);
begin
  assert (select count(*) = 1 and min(delta_quarters) = -60 from safari_private.token_ledger
    where owner_id = artist and event_key = 'art:neon:' || artist);
  assert (select count(*) = 1 and min(delta_quarters) = 600 from safari_private.token_ledger
    where owner_id = artist and event_key like 'plus:%');
  assert (select royal_spent = 10 and royal_granted = 1 and token_quarters_granted = 600
    from safari_private.plus_redemptions where owner_id = artist);
  assert not exists (select from safari_private.plus_redemptions where owner_id = second);
  assert (select royal_coins = 1 and token_quarters = 0 from safari_private.neon_purchases where owner_id = second);
  assert not exists (select from safari_private.token_ledger where owner_id = second and event_key like 'art:neon:%');
  begin
    update safari_private.neon_purchases set bought_at = now() where owner_id = artist;
    raise exception 'Receipt edited';
  exception when raise_exception then assert sqlerrm like '%append-only%'; end;
  begin
    delete from safari_private.plus_redemptions where owner_id = artist;
    raise exception 'Receipt deleted';
  exception when raise_exception then assert sqlerrm like '%append-only%'; end;

  update safari_private.exchange_accounts
    set token_month = date_trunc('month',now() at time zone 'UTC')::date - 1 where owner_id = artist;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  assert public.safari_exchange_status() @> '{"balance_quarters":600,"plan":"cs-plus","neon_owned":true}';
  assert public.safari_redeem_plus(artist) @> '{"status":"owned","wallet":{"balance_quarters":600}}';
  assert public.safari_buy_neon(artist,'royal')->>'status' = 'owned';

  update safari_private.exchange_accounts set paid_until = statement_timestamp() where owner_id = artist;
  assert public.safari_exchange_status() @> '{"plan":"standard","paid_until":null,"neon_owned":true}';
  assert (public.safari_exchange_status()->>'royal_coins')::integer = coins_after_spin;
  update safari_private.exchange_accounts set royal_coins = 0 where owner_id = current_setting('test.expired')::uuid;
  perform set_config('request.jwt.claim.sub',current_setting('test.expired'),true);
  assert public.safari_buy_neon(auth.uid(),'royal') @>
    '{"status":"insufficient","wallet":{"neon_owned":false,"royal_coins":0,"balance_quarters":600}}';
  update safari_private.exchange_accounts set plan = 'explorer', royal_coins = 20,
    paid_until = statement_timestamp() + interval '1 day' where owner_id = second;
  perform set_config('request.jwt.claim.sub',second::text,true);
  assert public.safari_redeem_plus(second) @> '{"status":"owned","wallet":{"plan":"explorer","royal_coins":20}}';

  delete from auth.users where id = artist;
  assert not exists (select from safari_private.neon_purchases where owner_id = artist);
  assert not exists (select from safari_private.plus_redemptions where owner_id = artist);
end;
$$;
rollback;
