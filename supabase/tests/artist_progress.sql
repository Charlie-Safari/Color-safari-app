-- Disposable local database only. Creates two fictional artists inside a rollback.
begin;
select set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
select set_config('test.other', gen_random_uuid()::text, true);
insert into auth.users(id) values (auth.uid()),(current_setting('test.other')::uuid);
insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
  values ('art:' || auth.uid(),auth.uid(),-3),('other:' || auth.uid(),auth.uid(),-2);
do $$
begin
  assert not has_function_privilege('anon','public.safari_artist_progress()','execute');
  assert not has_function_privilege('anon','public.safari_my_avatar()','execute');
  assert not has_table_privilege('authenticated','safari_private.portraits','select,insert,update,delete');
  assert not has_table_privilege('authenticated','safari_private.artist_milestones','select,insert,update,delete');
  assert not has_table_privilege('authenticated','safari_private.reactions','select,insert,update,delete');
end;
$$;

set local role authenticated;
do $$
declare
  artist uuid := current_setting('request.jwt.claim.sub')::uuid;
  draft uuid := gen_random_uuid();
  post uuid := gen_random_uuid();
  picture text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  portrait jsonb := '{"face":"neutral","skin":"#bb754b","cut":"emo","hair":"#fffaf1","eyes":"rainbow","shirt":"#f5b8e1","heart":"#aa1111","sticker":"heart","glasses":"art","lips":false,"liner":true,"blush":false,"freckles":true}';
  data jsonb := jsonb_build_object('id',draft,'kind','draft','bookId','jungle-safari','page',0,
    'art',picture,'thumbnail',picture,'coverage',30,'drawing',jsonb_build_object('ink',picture,'fills',picture));
  result jsonb;
begin
  assert public.safari_my_avatar() is null;
  perform public.safari_save_avatar(portrait);
  assert public.safari_my_avatar() = portrait;
  begin
    perform public.safari_save_avatar(portrait || '{"eyes":"bad"}');
    raise exception 'Expected avatar validation';
  exception when raise_exception then assert sqlerrm = 'Invalid avatar choices.'; end;

  perform public.safari_save_artworks_v3(artist,jsonb_build_array(data));
  assert (select coverage = 30 from public.safari_artworks where id=draft);
  data := data || jsonb_build_object('revision',1,'art',picture || 'aaa','coverage',100);
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(data));
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(data));
  assert (select coverage = 100 and revision = 2 from public.safari_artworks where id=draft);
  result := public.safari_save_artworks_v3(artist,jsonb_build_array(data || jsonb_build_object('art',picture || 'bbb','coverage',17)));
  assert (result->0->>'forked')::boolean;
  assert (select coverage = 17 from public.safari_artworks where id=(result->0->>'id')::uuid);
  assert (select coverage = 100 from public.safari_artworks where id=draft);
  perform public.safari_update_artwork(artist,draft,'{"finishedAt":1}');
  perform public.safari_update_artwork(artist,draft,'{"finishedAt":null}');
  perform public.safari_update_artwork(artist,draft,'{"finishedAt":2}');
  perform public.safari_save_artworks_v3(artist,jsonb_build_array((data - 'drawing') || jsonb_build_object('kind','post','id',post)));
  perform public.safari_react(post,'heart');
  perform public.safari_react(post,'look');
  perform public.safari_react(post,null);
  perform public.safari_react(post,'devil');
  perform public.safari_follow_collection(artist,'stories',true);
  perform public.safari_follow_collection(artist,'stories',false);
  perform public.safari_follow_collection(artist,'stories',true);
  result := public.safari_artist_progress();
  assert result @> '{"started":1,"complete":1,"post":1,"finished":1,"reaction":1,"follow":1,"spent_quarters":3}';
  assert result->'reactions'->>post::text = 'devil';
  begin
    perform public.safari_save_artworks_v3(artist,jsonb_build_array(data || '{"coverage":101}'));
    raise exception 'Expected a rejected percentage';
  exception when raise_exception then assert sqlerrm = 'Invalid coverage.'; end;
  perform set_config('request.jwt.claim.sub',current_setting('test.other'),true);
  assert public.safari_my_avatar() is null;
  assert public.safari_artist_progress() = '{"started":0,"complete":0,"post":0,"finished":0,"reaction":0,"follow":0,"spent_quarters":0,"reactions":{}}'::jsonb;
  begin
    perform public.safari_react(post,'heart');
    raise exception 'Expected a hidden post';
  exception when raise_exception then assert sqlerrm = 'Post unavailable.'; end;
end;
$$;
reset role;
rollback;
