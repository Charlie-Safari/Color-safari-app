-- Run on a disposable database after the Guess Express filter migration.
begin;

do $$
declare
  sample text;
begin
  foreach sample in array array[
    'heck', 'Heck yes fr!', 'fr', 'AF', 'that looks good AF', 'fool', 'foo',
    'a duck on the lake', 'class', 'grasshopper', 'bass', 'hello world', 'shell', 'shiitake',
    'A knight trying to fold a fitted sheet', 'A horse nudging a snowman''s hat off'
  ] loop
    assert safari_private.guess_express_filter(sample) is null, 'Unexpected block: ' || sample;
  end loop;

  foreach sample in array array[
    'fuckary', 'Fak', 'Phuck', 'ph.u.c.k', 'f u c k', 'f4k', 'fucccking', 'f*ck', 'f***',
    U&'f\200Buck', 'fúçk', 'ｆｕｃｋ', 'shite', 'sh1t', 'S h i t', 'poop', 'poopy-looking',
    'P00P', 'duck off', 'duckoff', 'fork you', 'fudge off', 'dead ass', 'deadass', 'on god',
    'ong', 'omm', 'O.M.M', 'on my momma', 'gyatt', 'no cap', 'furry', 'fursuit', 'BDSM',
    'fetish', 'f.e.t.i.s.h', 's3x', 'p0rn', 'what the fuck'
  ] loop
    assert safari_private.guess_express_filter(sample) = 'blocked', 'Missed language filter: ' || sample;
  end loop;

  foreach sample in array array[
    '@maplelion', 'hi ＠test', '555-012-3456', '(555) 012-3456', '555 012 3456',
    '٥٥٥ ٠١٢ ٣٤٥٦', 'five five five zero one two three four five six',
    '555 zero one two 3456', 'text me', 'my handle is test123', 'add me on Discord',
    'try instagram spaceartist', 'https://test.invalid/q', 'test dot com', 'test.com'
  ] loop
    assert safari_private.guess_express_filter(sample) = 'contact', 'Missed contact filter: ' || sample;
  end loop;

  foreach sample in array array[
    'nigger', 'nigga', 'n i g g e r', 'n!gg3r', 'n1gg4', 'n!g.g.e.r',
    'n**ger', 'n***a', 'n*****', 'n word', 'wetback', 'rag head', 'k1ke'
  ] loop
    assert safari_private.guess_express_filter(sample) = 'flagged', 'Expected a sender-only flag';
  end loop;
  assert safari_private.guess_express_filter('Nigeria') is null;
  assert not has_function_privilege('authenticated','safari_private.guess_express_filter(text)','execute');
end $$;

insert into auth.users(id,email,raw_app_meta_data)
values
  ('22000000-0000-4000-8000-000000000001','filter-host@example.invalid','{"signup_age_tier":"seeker"}'),
  ('22000000-0000-4000-8000-000000000002','filter-partner@example.invalid','{"signup_age_tier":"seeker"}');

set local role authenticated;
do $$
declare
  host constant text := '22000000-0000-4000-8000-000000000001';
  partner constant text := '22000000-0000-4000-8000-000000000002';
  args jsonb;
  snapshot jsonb;
  prompt text;
  safe constant text := 'heck, this looks like a purple spaceship fr!';
begin
  perform set_config('request.jwt.claim.sub',host,true);
  args := jsonb_build_object('code',public.safari_guess_express('open_lobby')->>'code','round',0);
  perform set_config('request.jwt.claim.sub',partner,true);
  assert public.safari_guess_express('join_open',args)->>'phase' = 'ready';
  perform set_config('request.jwt.claim.sub',host,true);
  prompt := public.safari_guess_express('start',args)->>'prompt';
  args := args || '{"round":1}';
  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('guess',args || jsonb_build_object('word',safe));
  assert snapshot->>'result' = 'miss' and snapshot->'guess'->>'word' = safe;

  snapshot := public.safari_guess_express('guess',args || '{"word":"n!gg3r"}');
  assert snapshot->>'result' = 'flagged' and snapshot->'guess'->>'word' = safe;
  assert snapshot->'guess'->>'seq' = '1';

  snapshot := public.safari_guess_express('guess',args || '{"word":"duck off"}');
  assert snapshot->>'result' = 'blocked' and snapshot->'guess'->>'seq' = '1';
  snapshot := public.safari_guess_express('guess',args || '{"word":"contact me @test"}');
  assert snapshot->>'result' = 'contact' and snapshot->'guess'->>'seq' = '1';

  perform set_config('request.jwt.claim.sub',host,true);
  snapshot := public.safari_guess_express('state',args);
  assert snapshot->>'result' is null and snapshot->'guess'->>'word' = safe and snapshot->'guess'->>'seq' = '1';
  perform pg_sleep(.72);
  perform set_config('request.jwt.claim.sub',partner,true);
  snapshot := public.safari_guess_express('guess',args || jsonb_build_object('word',upper(prompt)));
  assert snapshot->>'result' = 'correct' and snapshot->'guess'->>'word' = upper(prompt);
  assert (snapshot->>'your_score')::numeric = 2;
end $$;

rollback;
