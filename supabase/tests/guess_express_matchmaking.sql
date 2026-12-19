-- Run on a disposable database after the matchmaking changes.
begin;

insert into auth.users(id,email,raw_app_meta_data)
values
  ('24000000-0000-4000-8000-000000000001','match-host@example.invalid','{"signup_age_tier":"seeker"}'),
  ('24000000-0000-4000-8000-000000000002','match-partner@example.invalid','{"signup_age_tier":"guide"}'),
  ('24000000-0000-4000-8000-000000000003','match-locked@example.invalid','{"signup_age_tier":"seeker"}'),
  ('24000000-0000-4000-8000-000000000004','match-teen@example.invalid','{"signup_age_tier":"adventurer"}'),
  ('24000000-0000-4000-8000-000000000005','match-new@example.invalid','{"signup_age_tier":"guide"}');

set local role authenticated;
do $$
declare
  host constant text := '24000000-0000-4000-8000-000000000001';
  partner constant text := '24000000-0000-4000-8000-000000000002';
  locked_host constant text := '24000000-0000-4000-8000-000000000003';
  teen constant text := '24000000-0000-4000-8000-000000000004';
  other_host constant text := '24000000-0000-4000-8000-000000000005';
  snapshot jsonb;
  room_args jsonb;
  locked_room jsonb;
  next_room jsonb;
  same_opponent_room jsonb;
  prompt text;
  turn_number integer;
begin
  perform set_config('request.jwt.claim.sub',locked_host,true);
  locked_room := jsonb_build_object('code',public.safari_guess_express('open_lobby','{"difficulty":"hard"}')->>'code');
  assert public.safari_guess_express('set_lobby_lock',locked_room || '{"locked":true}')->>'lobby_mode' = 'locked';
  perform set_config('request.jwt.claim.sub',teen,true);
  assert public.safari_guess_express('open_lobby')->>'phase' = 'waiting';

  perform set_config('request.jwt.claim.sub',partner,true);
  assert public.safari_guess_express('open_lobby')->>'phase' = 'waiting';
  assert (public.safari_guess_express('join_random')->>'no_open_lobby')::boolean;

  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('open_lobby','{"difficulty":"ultimate"}');
  room_args := jsonb_build_object('code',snapshot->>'code','round',0);

  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('join_random');
  assert snapshot->>'phase' = 'ready' and snapshot->>'difficulty' = 'ultimate';
  assert snapshot->>'code' = room_args->>'code';
  assert public.safari_guess_express('join_random')->>'code' = room_args->>'code';
  assert public.safari_guess_express('rematch',room_args)->>'phase' = 'ready';

  for turn_number in 1..12 loop
    if turn_number = 7 then
      perform set_config('request.jwt.claim.sub',partner,true);
      snapshot := public.safari_guess_express('rematch',room_args);
      assert snapshot->>'prompt' is null and not (snapshot->>'drawing')::boolean;
      assert (snapshot->>'round')::integer = 7 and (snapshot->>'your_score')::integer = 0;
      assert (public.safari_guess_express('rematch',room_args)->>'round')::integer = 7;
      perform set_config('request.jwt.claim.sub',host,true);
      snapshot := public.safari_guess_express('state',room_args);
    else
      perform set_config('request.jwt.claim.sub',case when turn_number % 2 = 1 then host else partner end,true);
      snapshot := public.safari_guess_express('start',room_args);
    end if;

    assert (snapshot->>'round')::integer = turn_number and (snapshot->>'drawing')::boolean;
    assert snapshot->>'code' = room_args->>'code';
    prompt := snapshot->>'prompt';
    assert prompt is not null;
    room_args := room_args || jsonb_build_object('round',turn_number);
    perform set_config('request.jwt.claim.sub',case when turn_number % 2 = 1 then partner else host end,true);
    snapshot := public.safari_guess_express('guess',room_args || jsonb_build_object('word',prompt));
    assert snapshot->>'phase' = 'solved';
    assert (snapshot->>'match_over')::boolean = (turn_number % 6 = 0);
  end loop;
  assert (snapshot->>'your_score')::integer = 3 and (snapshot->>'their_score')::integer = 3;
  assert public.safari_guess_express('leave',room_args)->>'phase' = 'closed';
  same_opponent_room := jsonb_build_object('code',public.safari_guess_express('open_lobby')->>'code');

  perform set_config('request.jwt.claim.sub',partner,true);
  assert (public.safari_guess_express('find_adventure',room_args)->>'no_open_lobby')::boolean;

  perform set_config('request.jwt.claim.sub',other_host,true);
  next_room := jsonb_build_object('code',public.safari_guess_express('open_lobby','{"difficulty":"advanced"}')->>'code');
  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('find_adventure',room_args);
  assert snapshot->>'code' = next_room->>'code' and snapshot->>'difficulty' = 'advanced';
  assert snapshot->>'phase' = 'ready';
  assert public.safari_guess_express('find_adventure',room_args)->>'code' = next_room->>'code';

  perform set_config('request.jwt.claim.sub',host,true);
  assert public.safari_guess_express('state',same_opponent_room)->>'phase' = 'waiting';
  perform set_config('request.jwt.claim.sub',locked_host,true);
  assert public.safari_guess_express('state',locked_room)->>'phase' = 'waiting';
end $$;

rollback;
