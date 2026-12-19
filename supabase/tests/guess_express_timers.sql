-- Run on a disposable database after the timed-round and wipe changes.
begin;

insert into auth.users(id, email, raw_app_meta_data)
select ('23000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'guess-timers-' || n || '@example.invalid', '{"signup_age_tier":"seeker"}'
from generate_series(1, 6) n;

set local role authenticated;
do $$
declare
  durations constant integer[] := array[120,90,60,90,120];
  difficulties constant text[] := array['easy','medium','hard','advanced','ultimate'];
  partner constant text := '23000000-0000-4000-8000-000000000006';
  host text;
  room_args jsonb;
  snapshot jsonb;
  drawing_call jsonb;
  wipe_call jsonb;
  prompt text;
begin
  for tier in 1..cardinality(difficulties) loop
    host := '23000000-0000-4000-8000-' || lpad(tier::text, 12, '0');
    perform set_config('request.jwt.claim.sub',host,true);
    snapshot := public.safari_guess_express('open_lobby',jsonb_build_object('difficulty',difficulties[tier]));
    assert snapshot->>'difficulty' = difficulties[tier];
    room_args := jsonb_build_object('code',snapshot->>'code','round',0);
    perform set_config('request.jwt.claim.sub',partner,true);
    assert public.safari_guess_express('join_open', room_args)->>'phase' = 'ready';

    perform set_config('request.jwt.claim.sub',host,true);
    snapshot := public.safari_guess_express('start',room_args);
    assert snapshot->>'phase' = 'drawing';
    assert (snapshot->>'remaining_ms')::integer = 1000 * durations[tier], 'Wrong time for ' || difficulties[tier];
    prompt := snapshot->>'prompt';
    room_args := room_args || '{"round":1}';

    if difficulties[tier] = 'easy' then
      drawing_call := room_args || jsonb_build_object('batch',gen_random_uuid(),'stroke',gen_random_uuid(),
        'brush','ink','size',9,'points','[[0,1000],[420,210]]'::jsonb);
      assert jsonb_array_length(public.safari_guess_express('ink',drawing_call)->'ink') = 1;
      wipe_call := room_args || jsonb_build_object('batch',gen_random_uuid(),'stroke',gen_random_uuid(),'brush','wipe');

      perform set_config('request.jwt.claim.sub',partner,true);
      assert jsonb_array_length(public.safari_guess_express('ink',wipe_call)->'ink') = 1;
      perform set_config('request.jwt.claim.sub',host,true);
      assert public.safari_guess_express('ink',wipe_call || '{"round":0}')->'ink'->1 is null;
      snapshot := public.safari_guess_express('ink',wipe_call || '{"since":1}');
      assert snapshot->'ink'->0->>'brush' = 'wipe';
      assert snapshot->>'phase' = 'drawing' and snapshot->>'prompt' = prompt;
      assert (snapshot->>'remaining_ms')::integer <= 120000;
      assert jsonb_array_length(public.safari_guess_express('ink',wipe_call)->'ink') = 2;

      perform set_config('request.jwt.claim.sub',partner,true);
      assert public.safari_guess_express('state',room_args || '{"since":1}')->'ink'->0->>'brush' = 'wipe';
      perform set_config('request.jwt.claim.sub',host,true);
      snapshot := public.safari_guess_express('ink',wipe_call ||
        jsonb_build_object('batch',gen_random_uuid(),'brush','undo','since',2));
      assert snapshot->'ink'->0->>'brush' = 'undo' and snapshot->'ink'->0->>'stroke' = wipe_call->>'stroke';
    end if;

    perform set_config('request.jwt.claim.sub',partner,true);
    snapshot := public.safari_guess_express('guess',room_args || jsonb_build_object('word',prompt));
    assert snapshot->>'phase' = 'solved' and snapshot->>'result' = 'correct';
    assert (snapshot->>'remaining_ms')::integer = 0 and (snapshot->>'your_score')::integer = 1;
    assert public.safari_guess_express('leave',room_args)->>'phase' = 'closed';
  end loop;
end $$;

rollback;
