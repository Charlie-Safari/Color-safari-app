-- Disposable migrated database. All artists, pictures and reactions roll back.
begin;
select set_config('test.publisher', gen_random_uuid()::text, true);
select set_config('test.reader', gen_random_uuid()::text, true);
insert into auth.users(id, email, raw_app_meta_data, raw_user_meta_data) values
  (current_setting('test.publisher')::uuid, 'private-publisher@example.invalid', '{"signup_age_tier":"kinder"}', '{"username":"Giraffe1"}'),
  (current_setting('test.reader')::uuid, 'private-reader@example.invalid', '{"signup_age_tier":"seeker"}', '{"username":"Giraffe2"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.publisher'), true);

do $$
declare
  publisher uuid := auth.uid();
  viewer uuid := current_setting('test.reader')::uuid;
  draft uuid := gen_random_uuid();
  upload uuid := gen_random_uuid();
  post uuid := gen_random_uuid();
  story jsonb;
  first_row record;
  second_row record;
  image text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  flattened text := 'data:image/jpeg;base64,/9j/1234567890123456';
  source text := 'data:image/png;base64,iVBORw0KGgoSOURCE123';
  drawing jsonb := jsonb_build_object('ink',image,'fills',image);
  item jsonb := jsonb_build_object('id',draft,'bookId','uploaded-' || upload,'page',0,
    'kind','draft','art',image,'thumbnail',flattened,'title','My story','tags',jsonb_build_array('Sky'),
    'drawing',drawing,'coverage',12);
begin
  perform public.safari_add_uploaded_page(publisher,upload,source,120,120,item);
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  assert not exists(select from public.safari_artworks where owner_id=publisher);
  assert not exists(select from public.safari_uploaded_pages where id=upload);
  assert not exists(select from public.safari_home_feed(null,null,null,null,10) f where f.owner_id=publisher);
  assert not exists(select from public.safari_home_post(publisher,draft));
  perform set_config('request.jwt.claim.sub', publisher::text, true);
  item := (item - 'drawing') || jsonb_build_object('id',post,'kind','post','art',flattened);
  perform public.safari_save_artworks_v3(publisher,jsonb_build_array(item));
  perform set_config('request.jwt.claim.sub', viewer::text, true);

  select to_jsonb(f) into strict story from public.safari_home_feed(null,null,null,null,10) f
    where f.owner_id=publisher and f.id=post;
  assert story->>'caption' = 'My story' and story->'tags' = '["Sky"]'::jsonb;
  assert story->>'thumbnail' = flattened and story->>'author_name'='Giraffe1';
  assert position('private-publisher@example.invalid' in story::text)=0;
  assert not (story ?| array['drawing','art','email','is_anonymous','signup_age_tier','favorite','source_image']);
  select to_jsonb(f) into strict story from public.safari_home_post(publisher,post) f;
  assert story->>'art'=flattened;
  assert not (story ?| array['drawing','email','source_image']);
  assert not exists(select from public.safari_artworks where owner_id=publisher);
  assert not exists(select from public.safari_uploaded_pages where id=upload);
  assert not exists(select from public.safari_home_post(publisher,draft));

  -- Artwork IDs are unique per owner. Identical IDs must keep reactions and author controls separate.
  perform public.safari_save_artworks_v3(viewer,jsonb_build_array(item || '{"bookId":"blank-canvas","title":"Another story"}'::jsonb));
  select * into strict first_row from public.safari_home_feed(null,null,null,null,1);
  select * into strict second_row from public.safari_home_feed(null,first_row.updated,first_row.owner_id,first_row.id,1);
  assert first_row.id=post and second_row.id=post and first_row.owner_id <> second_row.owner_id;
  assert not exists(select from public.safari_home_feed(null,second_row.updated,second_row.owner_id,second_row.id,1));
  perform public.safari_react_to_post(publisher,post,'heart');
  assert (select my_reaction='heart' from public.safari_home_feed(publisher,null,null,null,10) f where f.id=post);
  assert (select my_reaction is null from public.safari_home_feed(viewer,null,null,null,10) f where f.id=post);
  begin
    perform public.safari_manage_post(publisher,post,1,'{"remove":true}');
    raise exception 'A viewer removed another artist''s post.';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub', publisher::text, true);
  begin
    perform public.safari_manage_post(publisher,post,1,'{"caption":"Edited story"}');
    raise exception 'A published title changed.';
  exception when invalid_parameter_value then null; end;
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  select to_jsonb(f) into strict story from public.safari_home_feed(publisher,null,null,null,10) f where f.id=post;
  assert story->>'caption'='My story' and story->'tags'='["Sky"]'::jsonb;
  perform set_config('request.jwt.claim.sub', publisher::text, true);
  perform public.safari_manage_post(publisher,post,1,'{"remove":true}');
  assert exists(select from public.safari_artworks a where a.id=draft and a.drawing is not null);
  assert exists(select from public.safari_uploaded_pages where id=upload);
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  assert not exists(select from public.safari_home_feed(publisher,null,null,null,10) f where f.id=post);
  assert not exists(select from public.safari_home_post(publisher,post));
  assert exists(select from public.safari_home_post(viewer,post));
end;
$$;
reset role;
do $$ begin
  assert not has_function_privilege('anon','public.safari_home_feed(uuid,bigint,uuid,uuid,integer)','execute');
  assert not has_function_privilege('anon','public.safari_home_post(uuid,uuid)','execute');
  assert not has_function_privilege('anon','public.safari_react_to_post(uuid,uuid,text)','execute');
  assert not has_function_privilege('anon','public.safari_save_artworks_v3(uuid,jsonb)','execute');
end $$;
rollback;
