-- Run after the original gameplay and open-lobbies migrations.
begin;
insert into auth.users(id, email, raw_app_meta_data, raw_user_meta_data)
values
  ('21000000-0000-4000-8000-000000000001','lob-host@example.invalid','{"signup_age_tier":"seeker"}','{"username":"MapleLion"}'),
  ('21000000-0000-4000-8000-000000000002','lob-partner@example.invalid','{"signup_age_tier":"guide"}','{"username":"PaletteBird"}'),
  ('21000000-0000-4000-8000-000000000003','lob-other@example.invalid','{"signup_age_tier":"seeker"}','{"username":"CanvasFox"}'),
  ('21000000-0000-4000-8000-000000000004','lob-teen@example.invalid','{"signup_age_tier":"adventurer"}','{"username":"PaintOwl"}');

do $$ begin
  assert not has_function_privilege('anon','public.safari_guess_express(text,jsonb)','execute');
  assert not has_function_privilege('authenticated','safari_private.safari_guess_express(text,jsonb)','execute');
  assert not has_table_privilege('authenticated','safari_private.guess_express_rooms','select');
end $$;

set local role authenticated;
do $$
declare
  host constant text := '21000000-0000-4000-8000-000000000001';
  partner constant text := '21000000-0000-4000-8000-000000000002';
  other constant text := '21000000-0000-4000-8000-000000000003';
  teen constant text := '21000000-0000-4000-8000-000000000004';
  lobby jsonb;
  target jsonb;
  pin_args jsonb;
  code text;
  attempt integer;
begin
  perform set_config('request.jwt.claim.sub',host,true);
  assert public.safari_guess_express('open_lobby','{"difficulty":"impossible"}') ? 'error';
  lobby := public.safari_guess_express('open_lobby');
  assert lobby->>'difficulty' = 'easy';
  assert lobby->>'phase' = 'waiting' and lobby->>'lobby_title' = 'MapleLion';
  assert lobby->>'lobby_mode' = 'open' and lobby->>'lobby_pin' is null;
  target := jsonb_build_object('code',lobby->>'code');
  assert (public.safari_guess_express('lobby_list')->'lobbies'->0->>'yours')::boolean;

  perform set_config('request.jwt.claim.sub',teen,true);
  assert jsonb_array_length(public.safari_guess_express('lobby_list')->'lobbies') = 0;
  assert public.safari_guess_express('join_open',target) ? 'error';

  perform set_config('request.jwt.claim.sub',partner,true);
  lobby := public.safari_guess_express('lobby_list')->'lobbies'->0;
  assert lobby = jsonb_build_object('id',target->>'code','title','MapleLion','yours',false,'difficulty','easy');
  assert public.safari_guess_express('set_lobby_lock',target || '{"locked":true}') ? 'error';

  perform set_config('request.jwt.claim.sub',host,true);
  lobby := public.safari_guess_express('set_lobby_lock',target || '{"locked":true}');
  code := lobby->>'lobby_pin';
  pin_args := jsonb_build_object('code',code);
  assert lobby->>'lobby_mode' = 'locked' and code ~ '^[A-Z0-9]{5}$';
  assert public.safari_guess_express('set_lobby_lock',target || '{"locked":true}')->>'lobby_pin' = code;

  perform set_config('request.jwt.claim.sub',partner,true);
  assert jsonb_array_length(public.safari_guess_express('lobby_list')->'lobbies') = 0;
  assert public.safari_guess_express('join_open',target) ? 'error';
  assert public.safari_guess_express('join',target) ? 'error';
  assert public.safari_guess_express('state',target) ? 'error';

  perform set_config('request.jwt.claim.sub',host,true);
  lobby := public.safari_guess_express('set_lobby_lock',target || '{"locked":false}');
  assert lobby->>'lobby_mode' = 'open' and lobby->>'lobby_pin' is null;
  perform set_config('request.jwt.claim.sub',partner,true);
  assert public.safari_guess_express('lobby_list')->'lobbies'->0->>'title' = 'MapleLion';
  assert public.safari_guess_express('join_locked',pin_args) ? 'error';
  assert public.safari_guess_express('join_open',target)->>'phase' = 'ready';
  assert jsonb_array_length(public.safari_guess_express('lobby_list')->'lobbies') = 0;
  perform set_config('request.jwt.claim.sub',other,true);
  assert public.safari_guess_express('join_open',target) ? 'error';
  perform set_config('request.jwt.claim.sub',host,true);
  assert public.safari_guess_express('set_lobby_lock',target || '{"locked":true}')->>'lobby_mode' = 'open';
  assert public.safari_guess_express('leave',target)->>'phase' = 'closed';

  lobby := public.safari_guess_express('open_lobby','{"difficulty":"ultimate"}');
  assert lobby->>'difficulty' = 'ultimate';
  assert public.safari_guess_express('open_lobby','{"difficulty":"medium"}')->>'difficulty' = 'ultimate';
  target := jsonb_build_object('code',lobby->>'code');
  perform set_config('request.jwt.claim.sub',partner,true);
  assert public.safari_guess_express('lobby_list')->'lobbies'->0->>'difficulty' = 'ultimate';
  perform set_config('request.jwt.claim.sub',host,true);
  code := public.safari_guess_express('set_lobby_lock',target || '{"locked":true}')->>'lobby_pin';
  pin_args := jsonb_build_object('code',code);
  perform set_config('request.jwt.claim.sub',teen,true);
  assert public.safari_guess_express('join_locked',pin_args) ? 'error';
  perform set_config('request.jwt.claim.sub',partner,true);
  lobby := public.safari_guess_express('join_locked',pin_args);
  assert lobby->>'phase' = 'ready' and lobby->>'lobby_pin' is null;
  assert lobby->>'difficulty' = 'ultimate';
  assert public.safari_guess_express('join_locked',pin_args)->>'phase' = 'ready';
  perform set_config('request.jwt.claim.sub',other,true);
  assert public.safari_guess_express('join_locked',pin_args) ? 'error';
  for attempt in 2..12 loop
    assert public.safari_guess_express('join_locked',pin_args) ? 'error';
  end loop;
  assert public.safari_guess_express('join_locked',pin_args)->>'error' like 'Too many%';

  perform set_config('request.jwt.claim.sub',host,true);
  lobby := public.safari_guess_express('start',target || '{"round":0}');
  assert lobby->>'phase' = 'drawing' and lobby->>'prompt' is not null;
  perform set_config('test.locked_lobby_id',target->>'code',true);

  perform set_config('request.jwt.claim.sub',other,true);
  lobby := public.safari_guess_express('open_lobby','{"difficulty":"hard"}');
  assert lobby->>'lobby_mode' = 'open' and lobby->>'difficulty' = 'hard';
  perform set_config('test.idle_lobby_id',lobby->>'code',true);
end $$;

reset role;
update safari_private.guess_express_rooms set lobby_seen_at = clock_timestamp() - interval '50 seconds'
  where code = current_setting('test.idle_lobby_id');

set local role authenticated;
do $$
declare
  idle jsonb := jsonb_build_object('code',current_setting('test.idle_lobby_id'));
begin
  perform set_config('request.jwt.claim.sub','21000000-0000-4000-8000-000000000002',true);
  assert jsonb_array_length(public.safari_guess_express('lobby_list')->'lobbies') = 0;
  assert public.safari_guess_express('join_open',idle) ? 'error';
  perform set_config('request.jwt.claim.sub','21000000-0000-4000-8000-000000000003',true);
  assert public.safari_guess_express('state',idle)->>'phase' = 'waiting';
  perform set_config('request.jwt.claim.sub','21000000-0000-4000-8000-000000000002',true);
  assert public.safari_guess_express('lobby_list')->'lobbies'->0->>'title' = 'CanvasFox';
  assert public.safari_guess_express('join_open',idle)->>'difficulty' = 'hard';
end $$;

rollback;
