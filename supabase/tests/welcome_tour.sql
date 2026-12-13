-- Apply migrations to a disposable database first. Everything here rolls back.
begin;
select set_config('test.tour_new',gen_random_uuid()::text,true);
select set_config('test.tour_old',gen_random_uuid()::text,true);
select set_config('test.tour_other',gen_random_uuid()::text,true);
select set_config('test.tour_guest',gen_random_uuid()::text,true);
insert into auth.users(id,is_anonymous) values (current_setting('test.tour_new')::uuid,false),
  (current_setting('test.tour_old')::uuid,false), (current_setting('test.tour_other')::uuid,false),
  (current_setting('test.tour_guest')::uuid,true);
-- A pre-release account has no enrollment row.
delete from safari_private.welcome_tours where owner_id = current_setting('test.tour_old')::uuid;
set local role authenticated;
do $$
declare artist uuid := current_setting('test.tour_new')::uuid; other uuid := current_setting('test.tour_other')::uuid;
  old_artist uuid := current_setting('test.tour_old')::uuid; refused boolean := false;
begin
  perform set_config('request.jwt.claim.sub',old_artist::text,true);
  assert public.safari_welcome_tour(old_artist) is null;
  assert public.safari_welcome_tour(old_artist,3) is null;
  assert public.safari_redeem_wild_card('safari')->>'status' = 'ineligible';
  assert public.safari_exchange_status() @> '{"balance_quarters":40,"royal_coins":0}'::jsonb;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  begin perform public.safari_welcome_tour(other,11); exception when raise_exception then refused := true; end;
  assert refused;
  assert public.safari_welcome_tour(artist) = 0;
  assert public.safari_welcome_tour(artist,3) = 3;
  assert public.safari_welcome_tour(artist,1) = 3;
  assert public.safari_exchange_status() @> '{"balance_quarters":40,"royal_coins":0}'::jsonb;
  assert public.safari_redeem_wild_card(' SAFaRi ') @> '{"status":"claimed","tokens":15,"royal_coins":2}'::jsonb;
  assert public.safari_welcome_tour(artist) = 4;
  assert public.safari_redeem_wild_card('safari')->>'status' = 'already_claimed';
  assert public.safari_exchange_status() @> '{"balance_quarters":100,"royal_coins":2}'::jsonb;
  assert public.safari_welcome_tour(artist,11) = 11 and public.safari_welcome_tour(artist,5) = 11;
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.safari_welcome_tour(other,11) = 11;
  assert public.safari_redeem_wild_card('Safari')->>'status' = 'claimed';
  assert public.safari_welcome_tour(other) = 11;
  perform set_config('request.jwt.claim.sub',current_setting('test.tour_guest'),true);
  assert public.safari_redeem_wild_card('safari')->>'status' = 'ineligible';
end;
$$;
reset role;
do $$ begin
  assert not has_table_privilege('authenticated','safari_private.welcome_tours','insert,update');
  assert not has_function_privilege('authenticated','safari_private.safari_redeem_wild_card(text)','execute');
  assert not has_function_privilege('anon','public.safari_welcome_tour(uuid,integer)','execute');
  assert (select count(*)=2 from safari_private.wild_card_claims c join safari_private.wild_cards w on w.id=c.card_id
    where w.code_hash = sha256(convert_to('safari','UTF8')) and c.owner_id in (
      current_setting('test.tour_new')::uuid,current_setting('test.tour_other')::uuid));
end; $$;
rollback;
