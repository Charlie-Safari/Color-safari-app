-- Run on a disposable database after the shared-play migration.
begin;

do $$
declare
  sample text;
begin
  foreach sample in array array[
    'weed', 'pot', 'herb', 'hemp', 'a high tree branch', 'A watched pot never boils',
    'the sweet taste of the cherry', 'bongos'
  ] loop
    assert safari_private.guess_express_filter(sample) is null, sample;
  end loop;
  foreach sample in array array[
    'marijuana', 'MARIJUANA flower', 'ganja', 'mota!', 'a bong', 'BONGS', 'dab rig',
    'cannabis', 'a reference to cocaine'
  ] loop
    assert safari_private.guess_express_filter(sample) = 'blocked', sample;
  end loop;
  foreach sample in array array[
    'safari123', 'x123x', 'try x_123x later', '123safari', 'ｓａｆａｒｉ１２３', 'safari١٢٣'
  ] loop
    assert safari_private.guess_express_filter(sample) = 'contact', sample;
  end loop;
  assert safari_private.guess_express_filter('map 12') is null;
  assert safari_private.guess_express_filter('hello @maple', true) = 'contact';
  assert safari_private.guess_express_filter('marijuana', true) = 'blocked';
  assert not has_function_privilege('authenticated','safari_private.guess_express_filter(text,boolean)','execute');
  assert not has_function_privilege('authenticated','safari_private.guess_express_player_tier(uuid)','execute');
end $$;

-- A numeric fixture exercises the exception without changing the released vocabulary.
insert into safari_private.guess_express_prompts(word,difficulty) values ('3D printer','advanced');
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data,is_anonymous) values
  ('26000000-0000-4000-8000-000000000001','shared-adult@example.invalid','{"signup_age_tier":"seeker"}','{"username":"MapleLion"}',false),
  ('26000000-0000-4000-8000-000000000002','shared-explorer@example.invalid',
    '{"signup_age_tier":"explorer","guess_express_parent_permission":true}','{"username":"PrivateChild123"}',false),
  ('26000000-0000-4000-8000-000000000003','shared-kinder@example.invalid',
    '{"signup_age_tier":"kinder","guess_express_parent_permission":true}','{"username":"PrivateChild456"}',false),
  ('26000000-0000-4000-8000-000000000004','shared-unapproved@example.invalid',
    '{"signup_age_tier":"kinder"}','{"guess_express_parent_permission":true}',false),
  ('26000000-0000-4000-8000-000000000005','shared-anonymous@example.invalid',
    '{"signup_age_tier":"kinder","guess_express_parent_permission":true}','{}',true),
  ('26000000-0000-4000-8000-000000000006','shared-teen@example.invalid','{"signup_age_tier":"adventurer"}','{}',false);

set local role authenticated;
do $$
declare
  adult constant text := '26000000-0000-4000-8000-000000000001';
  explorer constant text := '26000000-0000-4000-8000-000000000002';
  kinder constant text := '26000000-0000-4000-8000-000000000003';
  unapproved constant text := '26000000-0000-4000-8000-000000000004';
  anonymous constant text := '26000000-0000-4000-8000-000000000005';
  teen constant text := '26000000-0000-4000-8000-000000000006';
  args jsonb;
  snapshot jsonb;
  prompt text;
  allowed_guess text;
  pin text;
begin
  perform set_config('request.jwt.claim.sub',unapproved,true);
  assert public.safari_guess_express('lobby_list') ? 'error';
  assert public.safari_guess_express('open_lobby') ? 'error';
  assert public.safari_guess_express('join_random') ? 'error';
  perform set_config('request.jwt.claim.sub',anonymous,true);
  assert public.safari_guess_express('open_lobby') ? 'error';

  perform set_config('request.jwt.claim.sub',adult,true);
  snapshot := public.safari_guess_express('open_lobby','{"difficulty":"ultimate"}');
  assert snapshot->>'lobby_title' = 'MapleLion';
  args := jsonb_build_object('code',snapshot->>'code','round',0);
  perform set_config('request.jwt.claim.sub',explorer,true);
  snapshot := public.safari_guess_express('lobby_list')->'lobbies'->0;
  assert snapshot->>'id' = args->>'code' and snapshot->>'difficulty' = 'ultimate';
  assert snapshot->>'title' = 'Safari artist';
  snapshot := public.safari_guess_express('join_random');
  assert snapshot->>'phase' = 'ready' and snapshot->>'difficulty' = 'ultimate';
  assert snapshot->>'code' = args->>'code' and (snapshot->>'vocabulary_only')::boolean;

  perform set_config('request.jwt.claim.sub',adult,true);
  prompt := public.safari_guess_express('start',args)->>'prompt';
  args := args || '{"round":1}';
  perform set_config('request.jwt.claim.sub',explorer,true);
  snapshot := public.safari_guess_express('guess',args || '{"word":"hello from the guessing side"}');
  assert snapshot->>'result' = 'private_miss' and snapshot->'guess'->>'word' is null;
  assert public.safari_guess_express('guess',args || '{"word":"3D printer"}')->>'result' = 'wait';
  assert public.safari_guess_express('guess',args || '{"word":"hello safari123"}')->>'result' = 'contact';
  assert public.safari_guess_express('guess',args || '{"word":"ganja"}')->>'result' = 'blocked';
  assert public.safari_guess_express('guess',args || '{"word":"3D-printer"}')->>'result' = 'contact';

  perform set_config('request.jwt.claim.sub',adult,true);
  snapshot := public.safari_guess_express('state',args);
  assert snapshot->'guess'->>'word' is null and snapshot->>'result' is null;
  perform pg_sleep(.72);
  perform set_config('request.jwt.claim.sub',explorer,true);
  snapshot := public.safari_guess_express('guess',args || '{"word":"3d printer"}');
  assert snapshot->>'result' = 'miss' and snapshot->'guess'->>'word' = '3D printer';
  assert snapshot->'guess'->>'seq' = '1';
  perform set_config('request.jwt.claim.sub',adult,true);
  assert public.safari_guess_express('state',args)->'guess'->>'word' = '3D printer';
  perform pg_sleep(.72);
  perform set_config('request.jwt.claim.sub',explorer,true);
  snapshot := public.safari_guess_express('guess',args || jsonb_build_object('word',upper(prompt)));
  assert snapshot->>'phase' = 'solved' and (snapshot->>'your_score')::numeric = 2;
  assert snapshot->'guess'->>'word' = prompt;

  prompt := public.safari_guess_express('start',args)->>'prompt';
  args := args || '{"round":2}';
  perform set_config('request.jwt.claim.sub',adult,true);
  snapshot := public.safari_guess_express('guess',args || '{"word":"the sweet taste of the cherry"}');
  assert snapshot->>'result' = 'private_miss' and snapshot->'guess'->>'word' is null;
  perform set_config('request.jwt.claim.sub',explorer,true);
  assert public.safari_guess_express('state',args)->'guess'->>'word' is null;
  perform pg_sleep(.72);
  perform set_config('request.jwt.claim.sub',adult,true);
  allowed_guess := case when prompt = 'A watched pot never boils' then 'apple' else 'A watched pot never boils' end;
  snapshot := public.safari_guess_express('guess',args || jsonb_build_object('word',upper(allowed_guess)));
  assert snapshot->'guess'->>'word' = allowed_guess and snapshot->>'result' = 'miss';
  perform set_config('request.jwt.claim.sub',explorer,true);
  assert public.safari_guess_express('state',args)->'guess'->>'word' = allowed_guess;
  assert public.safari_guess_express('leave',args)->>'phase' = 'closed';

  perform set_config('request.jwt.claim.sub',kinder,true);
  snapshot := public.safari_guess_express('open_lobby','{"difficulty":"advanced"}');
  args := jsonb_build_object('code',snapshot->>'code','round',0);
  assert snapshot->>'difficulty' = 'advanced' and snapshot->>'lobby_title' = 'Safari artist';
  perform set_config('request.jwt.claim.sub',teen,true);
  assert public.safari_guess_express('lobby_list')->'lobbies'->0->>'title' = 'Safari artist';
  snapshot := public.safari_guess_express('join_open',args);
  assert snapshot->>'phase' = 'ready' and (snapshot->>'vocabulary_only')::boolean;
  assert public.safari_guess_express('leave',args)->>'phase' = 'closed';

  perform set_config('request.jwt.claim.sub',adult,true);
  args := jsonb_build_object('code',public.safari_guess_express('open_lobby','{"difficulty":"hard"}')->>'code','round',0);
  pin := public.safari_guess_express('set_lobby_lock',args || '{"locked":true}')->>'lobby_pin';
  perform set_config('request.jwt.claim.sub',unapproved,true);
  assert public.safari_guess_express('join_locked',jsonb_build_object('code',pin)) ? 'error';
  perform set_config('request.jwt.claim.sub',teen,true);
  assert public.safari_guess_express('join_locked',jsonb_build_object('code',pin))->>'phase' = 'ready';
  perform set_config('request.jwt.claim.sub',adult,true);
  assert public.safari_guess_express('start',args)->>'phase' = 'drawing';
  args := args || '{"round":1}';
  perform set_config('request.jwt.claim.sub',teen,true);
  snapshot := public.safari_guess_express('guess',args || '{"word":"the sweet taste of the cherry"}');
  assert snapshot->>'result' = 'miss' and snapshot->'guess'->>'word' = 'the sweet taste of the cherry';
  assert not (snapshot->>'vocabulary_only')::boolean;
  assert public.safari_guess_express('guess',args || '{"word":"a bong"}')->>'result' = 'blocked';
  assert public.safari_guess_express('guess',args || '{"word":"safari123"}')->>'result' = 'contact';
  assert public.safari_guess_express('leave',args)->>'phase' = 'closed';

  perform set_config('request.jwt.claim.sub',adult,true);
  args := jsonb_build_object('code',public.safari_guess_express('open_lobby','{"difficulty":"medium"}')->>'code');
  pin := public.safari_guess_express('set_lobby_lock',args || '{"locked":true}')->>'lobby_pin';
  perform set_config('request.jwt.claim.sub',kinder,true);
  snapshot := public.safari_guess_express('join_locked',jsonb_build_object('code',pin));
  assert snapshot->>'phase' = 'ready' and (snapshot->>'vocabulary_only')::boolean;
  perform set_config('test.guess_express_youth_room',args->>'code',true);
end $$;

reset role;
update auth.users set raw_app_meta_data = raw_app_meta_data - 'guess_express_parent_permission'
  where id = '26000000-0000-4000-8000-000000000003';

set local role authenticated;
do $$
declare
  args jsonb := jsonb_build_object('code',current_setting('test.guess_express_youth_room'));
begin
  assert public.safari_guess_express('state',args) ? 'error';
  perform set_config('request.jwt.claim.sub','26000000-0000-4000-8000-000000000001',true);
  assert public.safari_guess_express('state',args)->>'phase' = 'closed';
end $$;

rollback;
