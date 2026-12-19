-- Run on a disposable database after the Guess Express hints migration.
begin;

do $$ begin
  assert safari_private.guess_express_hint('coral reef', 1) = 'co••• re••';
  assert safari_private.guess_express_hint('coral reef', 2) = 'coral ••••';
  assert safari_private.guess_express_hint('Déjà vu', 1) = 'Dé•• vu';
  assert safari_private.guess_express_hint('mirage', 2) = 'mirage';
  assert not has_function_privilege('authenticated','safari_private.guess_express_hint(text,integer)','execute');
end $$;

insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data)
values
  ('27000000-0000-4000-8000-000000000001','hint-host@example.invalid','{"signup_age_tier":"seeker"}','{"username":"MapleLion"}'),
  ('27000000-0000-4000-8000-000000000002','hint-partner@example.invalid','{"signup_age_tier":"guide"}','{"username":"PaletteBird"}'),
  ('27000000-0000-4000-8000-000000000003','hint-stranger@example.invalid','{"signup_age_tier":"adventurer"}','{"username":"WillowOwl"}');

set local role authenticated;
do $$
declare
  host constant text := '27000000-0000-4000-8000-000000000001';
  partner constant text := '27000000-0000-4000-8000-000000000002';
  stranger constant text := '27000000-0000-4000-8000-000000000003';
  drawer text;
  guesser text;
  room_args jsonb;
  snapshot jsonb;
  prompt text;
  stroke_args jsonb;
  mark jsonb;
  turn_no integer;
begin
  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('open_lobby','{"difficulty":"hard"}');
  room_args := jsonb_build_object('code',snapshot->>'code','round',0);
  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('join_open',room_args);
  assert snapshot->>'drawer_name' = 'MapleLion';
  assert public.safari_guess_express('hint',room_args || '{"hint":1}') ? 'error';

  for turn_no in 1..6 loop
    drawer := case when turn_no % 2 = 1 then host else partner end;
    guesser := case when turn_no % 2 = 1 then partner else host end;
    perform set_config('request.jwt.claim.sub',drawer,true);
    snapshot := public.safari_guess_express('start',room_args);
    assert (snapshot->>'round')::integer = turn_no and snapshot->>'phase' = 'drawing';
    assert snapshot->>'drawer_name' = (case when turn_no % 2 = 1 then 'MapleLion' else 'PaletteBird' end);
    assert snapshot->>'hints_used' is null;
    prompt := snapshot->>'prompt';
    room_args := room_args || jsonb_build_object('round',turn_no);
    assert public.safari_guess_express('hint',room_args || '{"hint":1}') ? 'error';

    if turn_no = 1 then
      assert char_length(public.safari_guess_express('definition',room_args)->>'definition') between 1 and 180;
      stroke_args := room_args || jsonb_build_object(
        'brush','ink','material','watercolor','size',9,'rainbow',true,
        'offset',32.25,'continued',true,'batch',gen_random_uuid(),'stroke',gen_random_uuid(),
        'points','[[20,22],[129,281]]'::jsonb);
      snapshot := public.safari_guess_express('ink',stroke_args);
      mark := snapshot->'ink'->0;
      assert mark->>'material' = 'watercolor' and (mark->>'rainbow')::boolean;
      assert (mark->>'offset')::numeric = 32.25 and (mark->>'continued')::boolean;
      assert jsonb_array_length(public.safari_guess_express('ink',stroke_args)->'ink') = 1;
      assert public.safari_guess_express('ink',stroke_args || jsonb_build_object('batch',gen_random_uuid(),'offset',-1)) ? 'error';
      assert public.safari_guess_express('ink',stroke_args || jsonb_build_object('batch',gen_random_uuid(),'material','unknown')) ? 'error';
      snapshot := public.safari_guess_express('ink',stroke_args || jsonb_build_object('batch',gen_random_uuid(),
        'stroke',gen_random_uuid(),'material','eraser'));
      assert snapshot->'ink'->1->>'material' = 'eraser' and not (snapshot->'ink'->1->>'rainbow')::boolean;

      perform set_config('request.jwt.claim.sub',stranger,true);
      assert public.safari_guess_express('hint',room_args || '{"hint":1}') ? 'error';
    end if;

    perform set_config('request.jwt.claim.sub',guesser,true);
    snapshot := public.safari_guess_express('state',room_args);
    assert snapshot->>'hints_used' = '0' and snapshot->>'prompt' is null;
    assert snapshot->>'hint_letters' is null and snapshot->>'hint_word' is null;
    assert public.safari_guess_express('hint',room_args || jsonb_build_object('hint',1,'round',turn_no-1)) ? 'error';
    assert public.safari_guess_express('hint',room_args || '{"hint":3}') ? 'error';
    if turn_no in (2,4) then
      snapshot := public.safari_guess_express('hint',room_args || '{"hint":1}');
      assert snapshot->>'hints_used' = '1' and snapshot->>'hint_letters' is not null;
      assert snapshot->>'hint_word' is null;
      assert public.safari_guess_express('hint',room_args || '{"hint":1}')->>'hints_used' = '1';
    end if;
    if turn_no in (3,4) then
      snapshot := public.safari_guess_express('hint',room_args || '{"hint":2}');
      assert (snapshot->>'hints_used')::integer = case when turn_no = 3 then 2 else 3 end;
      assert split_part(snapshot->>'hint_word',' ',1) = split_part(prompt,' ',1);
      assert snapshot->>'phase' = 'drawing';
      perform set_config('request.jwt.claim.sub',drawer,true);
      snapshot := public.safari_guess_express('state',room_args);
      assert snapshot->>'hint_letters' is null and snapshot->>'hint_word' is null;
      perform set_config('request.jwt.claim.sub',guesser,true);
    end if;

    snapshot := public.safari_guess_express('guess',room_args || jsonb_build_object('word',prompt));
    assert snapshot->>'phase' = 'solved' and snapshot->>'hints_used' is null;
    assert public.safari_guess_express('hint',room_args || '{"hint":2}') ? 'error';
    assert (public.safari_guess_express('guess',room_args || jsonb_build_object('word',prompt))->>'your_score')::numeric
      = (snapshot->>'your_score')::numeric;
  end loop;
  assert (snapshot->>'your_score')::numeric = 3.5 and (snapshot->>'their_score')::numeric = 4.5;

  snapshot := public.safari_guess_express('rematch',room_args);
  assert (snapshot->>'your_score')::numeric = 0 and (snapshot->>'their_score')::numeric = 0;
  perform set_config('test.hints_room',room_args->>'code',true);
end $$;
reset role;

update safari_private.guess_express_rooms set deadline = clock_timestamp() - interval '1 second'
  where code = current_setting('test.hints_room');
set local role authenticated;
do $$ begin
  perform set_config('request.jwt.claim.sub','27000000-0000-4000-8000-000000000002',true);
  assert public.safari_guess_express('hint',
    jsonb_build_object('code',current_setting('test.hints_room'),'round',7,'hint',1)) ? 'error';
end $$;
rollback;
