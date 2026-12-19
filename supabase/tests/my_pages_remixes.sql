begin;
create function pg_temp.qualify_fixture(p_author uuid,p_post uuid) returns void
language sql security definer set search_path='' as $$
  insert into safari_private.popular_color_posts(author_id,post_id) values(p_author,p_post);
$$;
select set_config('test.artist',gen_random_uuid()::text,true);
select set_config('test.reader',gen_random_uuid()::text,true);
select set_config('test.third',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
 (current_setting('test.artist')::uuid,'original@example.invalid','{"username":"Original","username_color":"#aabbcc"}'),
 (current_setting('test.reader')::uuid,'remix@example.invalid','{"username":"Remixer"}'),
 (current_setting('test.third')::uuid,'remix2@example.invalid','{"username":"Third"}');
update auth.users set raw_app_meta_data='{"signup_age_tier":"seeker"}' where id in (current_setting('test.artist')::uuid,current_setting('test.reader')::uuid,current_setting('test.third')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.artist'),true);
do $$
declare
  artist uuid := auth.uid(); reader uuid := current_setting('test.reader')::uuid; third uuid := current_setting('test.third')::uuid;
  source uuid := gen_random_uuid(); original_post uuid := gen_random_uuid(); remix_post uuid := gen_random_uuid();
  second_remix uuid := gen_random_uuid(); copy uuid; third_copy uuid; tr record; rev integer;
  blank text := 'data:image/png;base64,iVBORw0KGgoSOURCE123456789';
  colored text := 'data:image/jpeg;base64,/9j/12345678901234567890';
  draft jsonb := jsonb_build_object('kind','draft','id',source,'bookId','uploaded-'||source,'page',0,
    'colorableTemplate',true,'art',blank,'thumbnail',blank,'title','','tags','[]'::jsonb,
    'originalTitle','Gerry Giraffe Sunset','drawing',jsonb_build_object('ink',blank,'fills',blank));
  publication jsonb := (draft - 'drawing' - 'originalTitle') || jsonb_build_object('kind','post','id',original_post,
    'art',colored,'thumbnail',colored,'title','Desert gold');
begin
  begin
    perform public.safari_add_uploaded_page(artist,source,blank,100,90,draft || jsonb_build_object('originalTitle','   '));
    raise exception 'Accepted blank title';
  exception when invalid_parameter_value then null; end;
  perform public.safari_add_uploaded_page(artist,source,blank,100,90,draft);
  assert exists(select from public.safari_uploaded_pages where id=source and original_title='Gerry Giraffe Sunset' and image=blank);
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(draft || jsonb_build_object('art',colored,'title','Draft title','revision',1)));
  perform public.safari_add_uploaded_page(artist,source,blank,100,90,draft);
  assert (select count(*)=1 from public.safari_artworks where book_id='uploaded-'||source);
  assert exists(select from public.safari_artworks where id=source and art=colored and title='Draft title'), 'lost-response retry clobbered progress';
  begin
    perform public.safari_add_uploaded_page(artist,source,blank,100,90,draft || jsonb_build_object('originalTitle','renamed'));
    raise exception 'Overwrote initial title';
  exception when invalid_parameter_value then null; end;
  perform public.safari_publish_artwork(artist,publication,true);
  perform pg_temp.qualify_fixture(artist,original_post);
  select * into strict tr from public.safari_home_post(artist,original_post);
  assert tr.original_title='Gerry Giraffe Sunset' and tr.caption='Desert gold' and tr.own_original_id=source and not tr.is_remix;
  perform set_config('request.jwt.claim.sub',reader::text,true);
  copy := public.safari_save_color_this(reader,artist,original_post);
  assert exists(select from public.safari_color_this_library where id=copy and color_this_title='Gerry Giraffe Sunset' and image=blank);
  select * into strict tr from public.safari_gallery_page_sources(reader,array[copy]);
  assert tr.is_remix and tr.original_owner_id=artist and tr.original_author_name='Original'
     and tr.original_author_color='#aabbcc' and tr.template_eligible;
  assert not exists(select from public.safari_gallery_page_sources(reader,array[source]));
  begin
    perform public.safari_gallery_page_sources(artist,array[source]);
    raise exception 'Another owner’s gallery metadata is visible';
  exception when insufficient_privilege then null; end;
  perform public.safari_publish_artwork(reader,publication || jsonb_build_object('id',remix_post,'bookId','uploaded-'||copy,'title','Disco Gerry'),true);
  perform pg_temp.qualify_fixture(reader,remix_post);
  select * into strict tr from public.safari_home_feed(reader) where id=remix_post;
  assert tr.caption='Disco Gerry' and tr.original_title='Gerry Giraffe Sunset' and tr.original_author_name='Original'
    and tr.author_name='Remixer' and tr.is_remix and tr.own_original_id is null and tr.allow_template;
  perform set_config('request.jwt.claim.sub',third::text,true);
  third_copy := public.safari_save_color_this(third,reader,remix_post);
  assert third_copy=public.safari_save_color_this(third,artist,original_post), 'same source added twice through original and remix';
  assert exists(select from public.safari_shared_template(reader,remix_post) where image=blank);
  perform public.safari_publish_artwork(third,publication || jsonb_build_object('id',second_remix,'bookId','uploaded-'||third_copy,'title','Ocean Gerry'),true);
  assert exists(select from public.safari_home_feed(third) where original_owner_id=artist and original_title='Gerry Giraffe Sunset' and allow_template);
  perform set_config('request.jwt.claim.sub',artist::text,true);
  assert exists(select from public.safari_home_post(third,second_remix) where own_original_id=source and original_owner_id=artist);
  select revision into rev from public.safari_artworks where id=original_post;
  begin
    perform public.safari_manage_post(artist,original_post,rev,'{"caption":"Artist changed the post title"}');
    raise exception 'Published caption changed';
  exception when invalid_parameter_value then null; end;
  select revision into rev from public.safari_artworks where id=source;
  perform public.safari_delete_project(artist,source,rev);
  assert exists(select from public.safari_uploaded_pages where id=source and image=blank and original_title='Gerry Giraffe Sunset');
  assert exists(select from public.safari_home_post(artist,original_post) where caption='Desert gold' and original_title='Gerry Giraffe Sunset');
  select revision into rev from public.safari_artworks where id=original_post;
  perform public.safari_set_template_sharing(artist,original_post,rev,false);
  perform set_config('request.jwt.claim.sub',third::text,true);
  assert not exists(select from public.safari_shared_template(reader,remix_post));
  assert not exists(select from public.safari_shared_template(third,second_remix));
  assert not exists(select from public.safari_color_this_library where id=third_copy);
  assert exists(select from public.safari_home_post(reader,remix_post) where original_title='Gerry Giraffe Sunset' and original_author_name='Original'
    and caption='Disco Gerry' and not allow_template and not template_eligible);
  assert exists(select from public.safari_gallery_page_sources(third,array[third_copy]) where is_remix and not template_eligible);
  begin
    perform public.safari_save_color_this(third,reader,remix_post);
    raise exception 'A remix bypassed revocation of the original grant';
  exception when no_data_found then null; end;
end $$;
reset role;
do $$ begin
 assert not has_function_privilege('anon','public.safari_gallery_page_sources(uuid,uuid[])','execute');
 assert not has_table_privilege('authenticated','safari_private.my_page_lineage','select');
end $$;
rollback;
