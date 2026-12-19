begin;
create function pg_temp.qualify_fixture(p_author uuid,p_post uuid) returns void
language sql security definer set search_path='' as $$
  insert into safari_private.popular_color_posts(author_id,post_id) values(p_author,p_post);
$$;
select set_config('test.publisher', gen_random_uuid()::text, true);
select set_config('test.reader', gen_random_uuid()::text, true);
insert into auth.users(id,email,raw_user_meta_data) values
(current_setting('test.publisher')::uuid, 'publisher@example.invalid', '{"username":"Publisher"}'),
(current_setting('test.reader')::uuid, 'reader@example.invalid', '{"username":"Reader"}');
update auth.users set raw_app_meta_data='{"signup_age_tier":"seeker"}' where id in (current_setting('test.publisher')::uuid,current_setting('test.reader')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.publisher'), true);
do $$
declare
  publisher uuid := auth.uid();
  viewer uuid := current_setting('test.reader')::uuid;
  draft uuid := gen_random_uuid();
  upload uuid := gen_random_uuid();
  post uuid := gen_random_uuid();
  private_post uuid := gen_random_uuid();
  blank_post uuid := gen_random_uuid();
  official_post uuid := gen_random_uuid();
  source text := 'data:image/png;base64,iVBORw0KGgoSOURCE123456789';
  layer text := 'data:image/png;base64,iVBORw0KGgoLAYER1234567890';
  art text := 'data:image/jpeg;base64,/9j/12345678901234567890';
  item jsonb := jsonb_build_object('id',draft,'bookId','uploaded-' || upload,'page',0,'kind','draft','colorableTemplate',true,
      'art',art,'thumbnail',art,'title','Page','tags','[]'::jsonb,
      'drawing',jsonb_build_object('ink',layer,'fills',layer));
begin
  perform public.safari_add_uploaded_page(publisher,upload,source,120,120,item);
  assert (select coverage is null from public.safari_artworks where owner_id=publisher and id=draft);
  item := item - 'drawing' || jsonb_build_object('id',post,'kind','post');
  perform public.safari_publish_artwork(publisher,item,true);
  perform pg_temp.qualify_fixture(publisher,post);
  perform public.safari_publish_artwork(publisher,item || jsonb_build_object('id',private_post),false);
  perform public.safari_publish_artwork(publisher,item || jsonb_build_object('id',blank_post,'bookId','blank-canvas'),false);
  begin
    perform public.safari_publish_artwork(publisher,item || jsonb_build_object('id',official_post,'bookId','jungle-safari','coverage',89),false);
    raise exception 'Expected 89%% official post to be blocked.';
  exception when invalid_parameter_value then null; end;
  perform public.safari_publish_artwork(publisher,item || jsonb_build_object('id',official_post,'bookId','jungle-safari','coverage',90),false);
  assert (select count(*)=3 and count(coverage)=0 from public.safari_artworks
    where owner_id=publisher and id in (post,private_post,blank_post));
  assert (select coverage=90 from public.safari_artworks where owner_id=publisher and id=official_post);
  assert (select coverage is null from public.safari_home_feed(publisher,null,null,null,40) where id=official_post);
  perform public.safari_delete_project(publisher,draft,1);
  assert exists(select 1 from public.safari_uploaded_pages where owner_id=publisher and id=upload), 'original lost when draft deleted';
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  assert not exists(select 1 from public.safari_uploaded_pages where owner_id=publisher), 'private originals exposed';
  assert exists(select 1 from public.safari_shared_template(publisher,post) t where t.image=source), 'shared original unavailable';
  assert not exists(select 1 from public.safari_shared_template(publisher,private_post)), 'private post exposed template';
  assert not exists(select 1 from public.safari_shared_template(publisher,blank_post)), 'blank canvas exposed template';
  assert (select allow_template from public.safari_home_feed(publisher,null,null,null,40) where id=post);
  perform set_config('request.jwt.claim.sub',publisher::text,true);
  perform public.safari_manage_post(publisher,post,1,'{"remove":true}');
  perform set_config('request.jwt.claim.sub',viewer::text,true);
  assert not exists(select 1 from public.safari_shared_template(publisher,post)), 'removed post exposed template';
end $$;
rollback;
