-- Run on a disposable database after the Guess Express definition changes.
begin;

do $$ begin
  assert (select count(*) = 146 from safari_private.guess_express_prompts where difficulty = 'hard' and definition is not null);
  assert not has_table_privilege('authenticated','safari_private.guess_express_prompts','select');
end $$;

insert into auth.users(id,email,raw_app_meta_data)
values
  ('25000000-0000-4000-8000-000000000001','definition-host@example.invalid','{"signup_age_tier":"seeker"}'),
  ('25000000-0000-4000-8000-000000000002','definition-partner@example.invalid','{"signup_age_tier":"guide"}'),
  ('25000000-0000-4000-8000-000000000003','definition-other@example.invalid','{"signup_age_tier":"seeker"}');

set local role authenticated;
do $$
declare
  host constant text := '25000000-0000-4000-8000-000000000001';
  partner constant text := '25000000-0000-4000-8000-000000000002';
  other constant text := '25000000-0000-4000-8000-000000000003';
  room_args jsonb;
  snapshot jsonb;
  reply jsonb;
  answer text;
  tier text;
begin
  foreach tier in array array['hard','medium'] loop
    perform set_config('request.jwt.claim.sub',host,true);
    snapshot := public.safari_guess_express('open_lobby',jsonb_build_object('difficulty',tier));
    room_args := jsonb_build_object('code',snapshot->>'code','round',0);
    perform set_config('request.jwt.claim.sub',partner,true);
    assert public.safari_guess_express('join_open',room_args)->>'phase' = 'ready';
    perform set_config('request.jwt.claim.sub',host,true);
    assert public.safari_guess_express('definition',room_args) ? 'error';
    snapshot := public.safari_guess_express('start',room_args);
    assert snapshot->>'phase' = 'drawing' and snapshot->>'difficulty' = tier;
    assert not (snapshot ? 'definition');
    answer := snapshot->>'prompt';
    room_args := room_args || '{"round":1}';
    reply := public.safari_guess_express('definition',room_args || '{"word":"fake prompt"}');
    if tier = 'hard' then
      assert char_length(reply->>'definition') between 1 and 180;
      assert reply->>'code' = room_args->>'code' and reply->>'round' = '1';
      assert public.safari_guess_express('definition',room_args || '{"round":0}') ? 'error';
    else
      assert reply ? 'error' and not (reply ? 'definition');
    end if;

    perform set_config('request.jwt.claim.sub',other,true);
    assert public.safari_guess_express('definition',room_args) ? 'error';
    perform set_config('request.jwt.claim.sub',partner,true);
    reply := public.safari_guess_express('definition',room_args);
    assert reply ? 'error' and not (reply ? 'definition');
    snapshot := public.safari_guess_express('state',room_args);
    assert not (snapshot ? 'definition') and snapshot->>'prompt' is null;
    assert public.safari_guess_express('guess',room_args || jsonb_build_object('word',answer))->>'result' = 'correct';
    perform set_config('request.jwt.claim.sub',host,true);
    assert public.safari_guess_express('definition',room_args) ? 'error';
    assert public.safari_guess_express('leave',room_args)->>'phase' = 'closed';
  end loop;
end $$;

rollback;
