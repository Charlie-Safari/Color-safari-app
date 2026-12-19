-- Run on a disposable migrated database.
begin;

do $$
begin
  assert (select count(*) = 2132 from safari_private.guess_express_prompts);
  assert (select count(*) = 531 from safari_private.guess_express_prompts where difficulty = 'easy');
  assert (select count(*) = 401 from safari_private.guess_express_prompts where difficulty = 'medium');
  assert (select count(*) = 146 and count(definition) = 146 from safari_private.guess_express_prompts where difficulty = 'hard');
  assert (select count(*) = 654 from safari_private.guess_express_prompts where difficulty = 'advanced');
  assert (select count(*) = 400 from safari_private.guess_express_prompts where difficulty = 'ultimate');
  assert (select count(*) = 386 from safari_private.guess_express_prompts where difficulty <> 'hard' and definition is not null);
  assert not exists(
    select from safari_private.guess_express_prompts
    where safari_private.guess_express_filter(word) is not null
       or safari_private.guess_express_guess_key(word) = ''
  );
  assert not exists(
    select from (values
      ('apple','easy'), ('jellyfish','medium'), ('hot air balloon','medium'), ('jack-in-the-box','medium'),
      ('silhouette','hard'), ('mars rover','hard'), ('ant colony cutaway','advanced'), ('chiaroscuro','advanced'),
      ('a knight trying to fold a fitted sheet','advanced'),
      ('déjà vu','ultimate'), ('the butterfly effect','ultimate'), ('barking up the wrong tree','ultimate')
    ) expected(word,difficulty)
    where not exists (select from safari_private.guess_express_prompts p
      where safari_private.guess_express_guess_key(p.word) = safari_private.guess_express_guess_key(expected.word)
        and p.difficulty = expected.difficulty)
  );
  assert safari_private.guess_express_guess_key('Déjà vu') = safari_private.guess_express_guess_key('deja-vu');
  assert safari_private.guess_express_guess_key('Hot-air balloon') = safari_private.guess_express_guess_key('hot air balloon');
  assert safari_private.guess_express_guess_key('Don’t judge a book by its cover')
    = safari_private.guess_express_guess_key('dont judge the book by its cover');
  assert safari_private.guess_express_guess_key('ham') <> safari_private.guess_express_guess_key('hammer');
end $$;

create temporary table expected_guess_express_tiers on commit drop as
select word, difficulty from safari_private.guess_express_prompts;
grant select on expected_guess_express_tiers to authenticated;

insert into auth.users(id, email, raw_app_meta_data)
select ('26000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
  'vocabulary-' || n || '@example.invalid', '{"signup_age_tier":"seeker"}'
from generate_series(1,6) n;

set local role authenticated;
do $$
declare
  tiers constant text[] := array['easy','medium','hard','advanced','ultimate'];
  guesser constant text := '26000000-0000-4000-8000-000000000006';
  host text;
  args jsonb;
  snapshot jsonb;
  answer text;
begin
  for i in 1..cardinality(tiers) loop
    host := '26000000-0000-4000-8000-' || lpad(i::text,12,'0');
    perform set_config('request.jwt.claim.sub',host,true);
    snapshot := public.safari_guess_express('open_lobby',jsonb_build_object('difficulty',tiers[i]));
    args := jsonb_build_object('code',snapshot->>'code','round',0);
    perform set_config('request.jwt.claim.sub',guesser,true);
    assert public.safari_guess_express('join_open',args)->>'phase' = 'ready';
    perform set_config('request.jwt.claim.sub',host,true);
    snapshot := public.safari_guess_express('start',args);
    answer := snapshot->>'prompt';
    assert exists(select from pg_temp.expected_guess_express_tiers p where p.word = answer and p.difficulty = tiers[i]);

    if tiers[i] = 'ultimate' then
      perform set_config('test.ultimate_room',args->>'code',true);
    else
      perform set_config('request.jwt.claim.sub',guesser,true);
      assert public.safari_guess_express('guess',args || jsonb_build_object('round',1,'word',answer))->>'result' = 'correct';
    end if;
  end loop;
end $$;

reset role;
update safari_private.guess_express_rooms set prompt = 'Déjà vu'
  where code = current_setting('test.ultimate_room');

set local role authenticated;
do $$
declare
  args jsonb := jsonb_build_object('code',current_setting('test.ultimate_room'),'round',1,'word','deja-vu');
  snapshot jsonb;
begin
  perform set_config('request.jwt.claim.sub','26000000-0000-4000-8000-000000000006',true);
  snapshot := public.safari_guess_express('guess',args);
  assert snapshot->>'result' = 'correct' and snapshot->>'phase' = 'solved';
  assert snapshot->>'prompt' = 'Déjà vu' and snapshot->'guess'->>'word' = 'deja-vu';
end $$;

rollback;
