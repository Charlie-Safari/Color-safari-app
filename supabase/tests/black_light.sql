-- Disposable database only.
begin;
set local timezone = 'UTC';
do $$
declare
  artist uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  child uuid := gen_random_uuid();
  guest uuid := gen_random_uuid();
  old_id uuid := gen_random_uuid();
  result jsonb;
  who uuid;
  design text;
begin
  assert not has_function_privilege('anon','public.safari_unlock_black_light(uuid,text)','execute');
  assert not has_function_privilege('anon','public.safari_buy_black_light(uuid,text)','execute');
  assert has_function_privilege('authenticated','public.safari_buy_black_light(uuid,text)','execute');
  assert not has_function_privilege('anon','public.safari_black_light_access(uuid)','execute');
  assert not has_table_privilege('authenticated','safari_private.black_light_rentals','select,insert,update,delete');
  insert into auth.users(id,raw_app_meta_data,is_anonymous) values
    (artist,'{"signup_age_tier":"adventurer"}',false),(other,'{"signup_age_tier":"guide"}',false),
    (child,'{"signup_age_tier":"explorer"}',false),(guest,'{"signup_age_tier":"seeker"}',true),
    (old_id,'{"signup_age_tier":"seeker"}',false);
  foreach who in array array[child,guest,other] loop
    perform set_config('request.jwt.claim.sub',case when who=other then artist else who end::text,true);
    begin
      perform public.safari_unlock_black_light(who,'octopus-reef');
      raise exception 'Unauthorized spend';
    exception when insufficient_privilege then null; end;
    begin
      perform public.safari_buy_black_light(who,'octopus-reef');
      raise exception 'Unauthorized Royal purchase';
    exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  begin
    perform public.safari_unlock_black_light(artist,'unlisted-art');
    raise exception 'Unknown page accepted';
  exception when check_violation then null; end;
  assert public.safari_black_light_access(artist)='{}'::jsonb;
  result := public.safari_unlock_black_light(artist,'octopus-reef');
  assert result->>'status'='unlocked';
  assert (result->>'ends_at')::timestamptz = statement_timestamp() + interval '1 month';
  assert public.safari_unlock_black_light(artist,'octopus-reef')->>'status'='active';
  assert (public.safari_exchange_status()->>'balance_quarters')::int=36;
  assert public.safari_black_light_access(artist) ? 'octopus-reef';
  assert not public.safari_black_light_access(artist) ? 'pearl-sisters';
  foreach design in array array['pearl-sisters','earthrise-boogie','greetings-from-orbit','soho-soundcheck','blue-ridge-daydream','canopy-duet','firefly-lane','elves-of-the-skywood','prism-overdrive'] loop
    assert public.safari_unlock_black_light(artist,design)->>'status'='unlocked';
  end loop;
  assert (public.safari_exchange_status()->>'balance_quarters')::int=0;
  assert public.safari_unlock_black_light(artist,'prism-overdrive')->>'status'='active';
  assert public.safari_buy_black_light(artist,'octopus-reef')->>'status'='insufficient';
  assert public.safari_black_light_access(artist)->>'octopus-reef'=result->>'ends_at';
  update safari_private.exchange_accounts set royal_coins=1 where owner_id=artist;
  result := public.safari_buy_black_light(artist,'octopus-reef');
  assert result='{"status":"purchased","ends_at":"infinity"}'::jsonb;
  assert public.safari_black_light_access(artist)->>'octopus-reef'='infinity';
  assert isfinite((public.safari_black_light_access(artist)->>'pearl-sisters')::timestamptz);
  assert public.safari_buy_black_light(artist,'octopus-reef')->>'status'='owned';
  assert (public.safari_exchange_status()->>'royal_coins')::int=0;
  assert (select count(*)=2 from safari_private.black_light_rentals
    where owner_id=artist and page_id='octopus-reef');
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.safari_black_light_access(other)='{}'::jsonb;
  update safari_private.exchange_accounts set token_month=date_trunc('month',now())::date-1 where owner_id=other;
  assert public.safari_unlock_black_light(other,'octopus-reef')->>'status'='insufficient';
  assert public.safari_black_light_access(other)='{}'::jsonb;
  perform set_config('request.jwt.claim.sub',old_id::text,true);
  insert into safari_private.black_light_rentals(owner_id,page_id,starts_at,ends_at)
    values(old_id,'canopy-duet',now()-interval '2 months', now()-interval '1 month');
  assert public.safari_black_light_access(old_id)='{}'::jsonb;
  assert public.safari_unlock_black_light(old_id,'canopy-duet')->>'status'='unlocked';
  assert (public.safari_exchange_status()->>'balance_quarters')::int=36;
  update safari_private.exchange_accounts set royal_coins=2 where owner_id=old_id;
  begin
    perform public.safari_buy_black_light(old_id,'unlisted-art');
    raise exception 'Unknown Royal page accepted';
  exception when check_violation then null; end;
  assert public.safari_buy_black_light(old_id,'pearl-sisters')->>'status'='purchased';
  assert public.safari_buy_black_light(old_id,'pearl-sisters')->>'status'='owned';
  assert public.safari_unlock_black_light(old_id,'pearl-sisters')->>'ends_at'='infinity';
  assert (public.safari_exchange_status()->>'royal_coins')::int=1;
  assert (public.safari_exchange_status()->>'balance_quarters')::int=36;
  update safari_private.exchange_accounts set token_month=date_trunc('month',now())::date-1 where owner_id=old_id;
  perform public.safari_exchange_status();
  assert public.safari_black_light_access(old_id)->>'pearl-sisters'='infinity';
end;
$$;
rollback;
