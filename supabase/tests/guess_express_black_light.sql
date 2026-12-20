-- Run with the Guess Express migrations on a disposable database.
begin;
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data)
values
  ('28000000-0000-4000-8000-000000000001','light-host@example.invalid','{"signup_age_tier":"seeker"}','{"username":"LightPainter"}'),
  ('28000000-0000-4000-8000-000000000002','light-partner@example.invalid','{"signup_age_tier":"guide"}','{"username":"MoonArtist"}');
insert into safari_private.neon_purchases(owner_id, token_quarters, royal_coins)
values ('28000000-0000-4000-8000-000000000001',60,0);

set local role authenticated;
do $$
declare
  owner_id constant text := '28000000-0000-4000-8000-000000000001';
  partner_id constant text := '28000000-0000-4000-8000-000000000002';
  room jsonb;
  board jsonb;
  light jsonb;
  prompt text;
begin
  perform set_config('request.jwt.claim.sub',owner_id,true);
  board := public.safari_guess_express('open_lobby','{"difficulty":"easy"}');
  room := jsonb_build_object('code',board->>'code','round',0);
  perform set_config('request.jwt.claim.sub',partner_id,true);
  perform public.safari_guess_express('join_open',room);
  perform set_config('request.jwt.claim.sub',owner_id,true);
  board := public.safari_guess_express('start',room);
  assert board @> '{"black_light_tools":true,"neon":true,"drawing":true,"round":1}';
  prompt := board->>'prompt';
  room := room || '{"round":1}';
  light := room || jsonb_build_object('brush','black_light','enabled',true,
    'stroke',gen_random_uuid(),'batch',gen_random_uuid());
  assert public.safari_guess_express('ink',light || '{"enabled":"true"}') ? 'error';
  assert public.safari_guess_express('ink',light - 'enabled') ? 'error';
  assert public.safari_guess_express('ink',light || '{"round":0}')->'ink' = '[]';
  board := public.safari_guess_express('ink',light || '{"word":"ignored"}');
  assert board->'ink'->0 @> '{"brush":"black_light","seq":1,"enabled":true}';
  assert not ((board->'ink'->0) ?| array['stroke','word']);
  assert public.safari_guess_express('ink',light)->'ink' = board->'ink';
  assert public.safari_guess_express('ink',light || jsonb_build_object(
    'batch',gen_random_uuid(),'brush','undo')) ? 'error';
  board := public.safari_guess_express('ink',room || jsonb_build_object(
    'brush','neon','rainbow',true,'size',9,'points','[[100,100],[200,200]]'::jsonb,
    'stroke',gen_random_uuid(),'batch',gen_random_uuid()));
  assert board->'ink'->1 @> '{"brush":"neon","rainbow":true}';
  perform public.safari_guess_express('ink',room || jsonb_build_object(
    'brush','wipe','stroke',gen_random_uuid(),'batch',gen_random_uuid()));

  perform set_config('request.jwt.claim.sub',partner_id,true);
  board := public.safari_guess_express('state',room);
  assert board @> '{"drawing":false,"neon":false,"prompt":null}';
  assert board->'ink'->0 @> '{"brush":"black_light","enabled":true}';
  assert board->'ink'->2->>'brush' = 'wipe';
  perform set_config('request.jwt.claim.sub',owner_id,true);
  board := public.safari_guess_express('ink',light || jsonb_build_object(
    'enabled',false,'batch',gen_random_uuid(),'since',3));
  assert jsonb_array_length(board->'ink') = 1 and board->'ink'->0 @> '{"enabled":false,"seq":4}';
  perform public.safari_guess_express('ink',light || jsonb_build_object('batch',gen_random_uuid()));
  perform set_config('request.jwt.claim.sub',partner_id,true);
  board := public.safari_guess_express('state',room || '{"since":3}');
  assert board->'ink'->0 @> '{"enabled":false}' and board->'ink'->1 @> '{"enabled":true}';
  board := public.safari_guess_express('guess',room || jsonb_build_object('word',prompt));
  assert board->>'phase' = 'solved';
  board := public.safari_guess_express('start',room);
  assert board->>'round' = '2' and board->'ink' = '[]';
  light := light || '{"round":2}';
  assert public.safari_guess_express('ink',light) ? 'error', 'Non-owner cannot enable Black Light';
  perform set_config('request.jwt.claim.sub',owner_id,true);
  assert public.safari_guess_express('ink',light)->'ink' = '[]', 'Guesser cannot change lighting';
end $$;
rollback;
