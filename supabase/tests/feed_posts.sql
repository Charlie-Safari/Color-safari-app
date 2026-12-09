-- Disposable database only. All artists and artwork roll back.
begin;
select set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
select set_config('test.other', gen_random_uuid()::text, true);
select set_config('test.old', gen_random_uuid()::text, true);
insert into auth.users(id) values (auth.uid()), (current_setting('test.other')::uuid);

-- An unmeasured picture from before the meter stays in the library only.
insert into public.safari_artworks(owner_id,id,kind,book_id,page,thumbnail,art,updated)
  values(auth.uid(),current_setting('test.old')::uuid,'post','jungle-safari',0,
    'data:image/png;base64,iVBORw0KGgobbbbbbb','data:image/png;base64,iVBORw0KGgobbbbbbb',42);
do $$
begin
  assert not has_function_privilege('anon','public.safari_manage_post(uuid,uuid,integer,jsonb)','execute');
  assert has_function_privilege('authenticated','public.safari_manage_post(uuid,uuid,integer,jsonb)','execute');
  assert not has_table_privilege('authenticated','public.safari_artworks','insert,update,delete');
end;
$$;

set local role authenticated;
do $$
declare
  artist uuid := current_setting('request.jwt.claim.sub')::uuid;
  other_artist uuid := current_setting('test.other')::uuid;
  old_post uuid := current_setting('test.old')::uuid;
  draft uuid := gen_random_uuid();
  post uuid := gen_random_uuid();
  archive uuid := gen_random_uuid();
  picture text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  drawing jsonb := jsonb_build_object('ink',picture,'fills',picture);
  item jsonb := jsonb_build_object('id',post,'bookId','blank-canvas','page',0,'kind','post',
    'art',picture,'thumbnail',picture,'title','Clouds','tags',jsonb_build_array('Sky'));
  data jsonb;
  bad jsonb;
  initial public.safari_artworks;
  current_item public.safari_artworks;
begin
  begin
    perform public.safari_manage_post(artist,old_post,1,'{"caption":"New caption"}');
    raise exception 'Unmeasured post edited.';
  exception when no_data_found then null; end;
  begin
    perform public.safari_react(old_post,'angel');
    raise exception 'Reaction on an unmeasured post.';
  exception when raise_exception then assert sqlerrm = 'Post unavailable.'; end;
  assert (select post_caption is null and updated = 42 and coverage is null and art = picture
    from public.safari_artworks where id = old_post);
  -- Preserve legacy images privately if they lack a complete coverage reading.
  perform public.safari_import_legacy(artist,'fixture',jsonb_build_array(
    item || jsonb_build_object('id',archive,'updated',1,'favorite',true),
    item || jsonb_build_object('id',gen_random_uuid(),'updated',2,'coverage',55)),null,true);
  assert (select count(*) = 2 from public.safari_artworks
    where post_removed_at is not null and art = picture and title = 'Clouds');
  assert (select favorite and coverage is null from public.safari_artworks where id = archive);
  assert (public.safari_artist_progress()->>'post')::int = 0;

  data := item || jsonb_build_object('id',draft,'kind','draft','drawing',drawing,'coverage',44);
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(data));
  begin
    perform public.safari_manage_post(artist,draft,1,'{"remove":true}');
    raise exception 'A draft appeared as a post.';
  exception when no_data_found then null; end;
  begin
    perform public.safari_save_artworks(artist,jsonb_build_array(item));
    raise exception 'An unmeasured image was posted.';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.safari_save_artworks_v2(artist,jsonb_build_array(item || '{"coverage":99}'));
    raise exception 'An incomplete image was posted.';
  exception when invalid_parameter_value then null; end;
  for bad in select value from jsonb_array_elements('[null,false,"100",0,99,99.999,101]') loop
    begin
      perform public.safari_save_artworks_v3(artist,jsonb_build_array(item || jsonb_build_object('coverage',bad)));
      raise exception 'Invalid coverage accepted.';
    exception when invalid_parameter_value then null; end;
  end loop;
  assert not exists (select from public.safari_artworks where id = post);
  item := item || '{"coverage":100}';
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(item));
  perform public.safari_update_artwork(artist,post,'{"favorite":true,"finishedAt":14}');
  select * into strict initial from public.safari_artworks where id = post;
  assert initial.coverage = 100 and initial.post_removed_at is null and initial.post_caption is null and initial.post_tags is null;
  perform public.safari_react(post,'heart');

  perform set_config('request.jwt.claim.sub',other_artist::text,true);
  begin
    perform public.safari_manage_post(artist,post,1,'{"remove":true}');
    raise exception 'Artist mismatch accepted.';
  exception when insufficient_privilege then null; end;
  begin
    perform public.safari_manage_post(other_artist,post,1,'{"caption":"Wrong owner"}');
    raise exception 'Foreign artwork edited.';
  exception when no_data_found then null; end;
  perform set_config('request.jwt.claim.sub',artist::text,true);

  for bad in select value from jsonb_array_elements(
    '[null,{},{"caption":false},{"caption":null},{"remove":false},{"remove":true,"tags":[]},
      {"tags":["red","Red"]},{"tags":[null]},{"tags":[42]},{"tags":[" "]},{"tags":"text"},
      {"tags":["1","2","3","4","5","6","7","8","9"]},{"title":"wrong field"}]')
    union all select jsonb_build_object('caption',repeat('x',281))
    union all select jsonb_build_object('tags',jsonb_build_array(repeat('x',31)))
  loop
    begin
      perform public.safari_manage_post(artist,post,1,bad);
      raise exception 'Invalid change accepted.';
    exception when invalid_parameter_value then null; end;
  end loop;

  perform public.safari_manage_post(artist,post,1,'{"caption":"Blue skies"}');
  begin
    perform public.safari_manage_post(artist,post,1,'{"remove":true}');
    raise exception 'Stale revision accepted.';
  exception when serialization_failure then null; end;
  perform public.safari_manage_post(artist,post,2,'{"tags":["Cool","Summer days"]}');
  assert (select post_caption = 'Blue skies' and post_tags = array['Cool','Summer days'] and revision = 3
    and title = 'Clouds' and tags = array['Sky'] from public.safari_artworks where id = post);
  perform public.safari_manage_post(artist,post,3,'{"caption":""}');
  perform public.safari_manage_post(artist,post,4,'{"tags":[]}');
  assert (select post_caption = '' and post_tags = '{}' from public.safari_artworks where id = post);
  perform public.safari_manage_post(artist,post,5,'{"remove":true}');
  begin
    perform public.safari_react(post,'angel');
    raise exception 'Reaction on a removed post.';
  exception when raise_exception then assert sqlerrm = 'Post unavailable.'; end;
  begin
    perform public.safari_manage_post(artist,post,6,'{"caption":"Reappear"}');
    raise exception 'Removed post edited.';
  exception when no_data_found then null; end;
  -- Retry after a lost publish response cannot put a deleted post back on Home.
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(item));
  select * into strict current_item from public.safari_artworks where id = post;
  assert current_item.post_removed_at is not null and current_item.revision = 6;
  assert (to_jsonb(current_item) - 'revision' - 'post_removed_at') = (to_jsonb(initial) - 'revision' - 'post_removed_at');
  assert (select coverage = 44 and revision = 1 and post_removed_at is null and art = picture
    from public.safari_artworks where id = draft);
  assert public.safari_artist_progress() @> '{"post":1,"reaction":1,"reactions":{}}';
end;
$$;
reset role;
rollback;
