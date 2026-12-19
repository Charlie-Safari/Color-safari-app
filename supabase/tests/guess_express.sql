-- Run on a disposable migrated database.
begin;
insert into auth.users(id,email,raw_app_meta_data)
values
  ('10000000-0000-4000-8000-000000000001','express-host@example.invalid','{"signup_age_tier":"seeker"}'),
  ('10000000-0000-4000-8000-000000000002','express-partner@example.invalid','{"signup_age_tier":"guide"}'),
  ('10000000-0000-4000-8000-000000000003','express-stranger@example.invalid','{"signup_age_tier":"seeker"}'),
  ('10000000-0000-4000-8000-000000000004','express-teen@example.invalid','{"signup_age_tier":"adventurer"}'),
  ('10000000-0000-4000-8000-000000000005','express-child@example.invalid','{"signup_age_tier":"kinder"}');

insert into safari_private.neon_purchases(owner_id,token_quarters,royal_coins)
values ('10000000-0000-4000-8000-000000000001',60,0);

do $$
begin
  assert not has_function_privilege('anon','public.safari_guess_express(text,jsonb)','execute');
  assert not has_table_privilege('authenticated','safari_private.guess_express_rooms','select');
  assert not has_table_privilege('authenticated','safari_private.guess_express_ink','select');
end $$;

set local role authenticated;
do $$
declare
  host constant text := '10000000-0000-4000-8000-000000000001';
  partner constant text := '10000000-0000-4000-8000-000000000002';
  stranger constant text := '10000000-0000-4000-8000-000000000003';
  teen constant text := '10000000-0000-4000-8000-000000000004';
  child constant text := '10000000-0000-4000-8000-000000000005';
  snapshot jsonb;
  params jsonb;
  mark jsonb;
  prompt text;
  first_prompt text;
  round_no integer;
begin
  perform set_config('request.jwt.claim.sub',child,true);
  assert public.safari_guess_express('create') ? 'error';
  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('create');
  assert snapshot->>'phase' = 'waiting' and (snapshot->>'neon')::boolean;
  params := jsonb_build_object('code',snapshot->>'code','round',0);
  assert public.safari_guess_express('create')->>'code' = params->>'code';

  perform set_config('request.jwt.claim.sub',teen,true);
  assert public.safari_guess_express('join',params) ? 'error';
  perform set_config('request.jwt.claim.sub',partner,true);
  assert public.safari_guess_express('join',params)->>'phase' = 'ready';
  assert public.safari_guess_express('start',params)->>'phase' = 'ready';
  perform set_config('request.jwt.claim.sub',stranger,true);
  assert public.safari_guess_express('state',params) ? 'error';
  assert public.safari_guess_express('join',params) ? 'error';

  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('start',params);
  assert snapshot->>'phase' = 'drawing' and (snapshot->>'remaining_ms')::int = 120000;
  first_prompt := snapshot->>'prompt';
  assert first_prompt is not null;
  params := params || '{"round":1}';
  mark := params || jsonb_build_object('batch',gen_random_uuid(),'stroke',gen_random_uuid(),
    'brush','neon','size',9,'points','[[0,1000],[430,210]]'::jsonb);
  snapshot := public.safari_guess_express('ink',mark);
  assert snapshot->'ink'->0->>'brush' = 'neon';
  assert jsonb_array_length(public.safari_guess_express('ink',mark)->'ink') = 1;
  assert public.safari_guess_express('ink',mark || jsonb_build_object('batch',gen_random_uuid(),'points',jsonb_build_array(jsonb_build_array(1010,2)))) ? 'error';
  assert (public.safari_guess_express('guess',params || jsonb_build_object('word',first_prompt))->>'your_score')::int = 0;
  snapshot := public.safari_guess_express('ink',mark || jsonb_build_object('batch',gen_random_uuid(),'brush','undo'));
  assert snapshot->'ink'->1->>'brush' = 'undo';

  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('state',params || '{"since":1}');
  assert snapshot->>'prompt' is null and not (snapshot->>'neon')::boolean;
  assert jsonb_array_length(snapshot->'ink') = 1 and snapshot->'ink'->0->>'brush' = 'undo';
  assert jsonb_array_length(public.safari_guess_express('ink',mark)->'ink') = 2;
  snapshot := public.safari_guess_express('guess',params || '{"word":"not a game word 123456789"}');
  assert snapshot->>'result' = 'contact' and snapshot->'guess'->>'word' is null;
  snapshot := public.safari_guess_express('guess',params || '{"word":"I think it is a floating teacup!"}');
  assert snapshot->>'result' = 'miss' and snapshot->'guess'->>'word' = 'I think it is a floating teacup!';
  assert public.safari_guess_express('guess',params || jsonb_build_object('word',first_prompt))->>'result' = 'wait';
  perform pg_sleep(.71);
  snapshot := public.safari_guess_express('guess',params || jsonb_build_object('word',upper(first_prompt)));
  assert snapshot->>'result' = 'correct' and snapshot->>'phase' = 'solved' and (snapshot->>'your_score')::int = 1;
  assert (public.safari_guess_express('guess',params || jsonb_build_object('word',first_prompt))->>'your_score')::int = 1;

  for round_no in 2..6 loop
    perform set_config('request.jwt.claim.sub',case when round_no % 2 = 0 then partner else host end,true);
    snapshot := public.safari_guess_express('start',params);
    assert (snapshot->>'round')::int = round_no and (snapshot->>'drawing')::boolean;
    prompt := snapshot->>'prompt';
    assert prompt is not null and prompt <> first_prompt;
    params := params || jsonb_build_object('round',round_no);
    if round_no = 2 then
      assert public.safari_guess_express('ink',mark || params) ? 'error';
      assert jsonb_array_length(public.safari_guess_express('ink',mark)->'ink') = 0;
    end if;
    perform set_config('request.jwt.claim.sub',case when round_no % 2 = 0 then host else partner end,true);
    snapshot := public.safari_guess_express('guess',params || jsonb_build_object('word',prompt));
    assert snapshot->>'result' = 'correct';
    assert (snapshot->>'match_over')::boolean = (round_no = 6);
  end loop;
  assert (snapshot->>'your_score')::int = 3 and (snapshot->>'their_score')::int = 3;
  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('start',params);
  assert (snapshot->>'round')::int = 7 and (snapshot->>'your_score')::int = 0;
  perform set_config('test.guess_express_code',params->>'code',true);
end $$;

reset role;
update safari_private.guess_express_rooms set deadline = clock_timestamp() - interval '1 second'
  where code = current_setting('test.guess_express_code');

set local role authenticated;
do $$
declare
  args jsonb := jsonb_build_object('code',current_setting('test.guess_express_code'),'round',7);
  snapshot jsonb := public.safari_guess_express('state',args);
begin
  assert snapshot->>'phase' = 'timeout' and snapshot->>'prompt' is not null;
  assert public.safari_guess_express('guess',args || jsonb_build_object('word',snapshot->>'prompt'))->>'result' is null;
  assert public.safari_guess_express('leave',args)->>'phase' = 'closed';
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  assert public.safari_guess_express('state',args)->>'phase' = 'closed';
end $$;
rollback;
