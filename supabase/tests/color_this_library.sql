begin;
create function pg_temp.qualify_fixture(p_author uuid,p_post uuid) returns void
language sql security definer set search_path='' as $$
  insert into safari_private.popular_color_posts(author_id,post_id) values(p_author,p_post);
$$;
select set_config('test.artist',gen_random_uuid()::text,true);
select set_config('test.reader',gen_random_uuid()::text,true);
select set_config('test.other',gen_random_uuid()::text,true);
insert into auth.users(id,email) values
  (current_setting('test.artist')::uuid,'source@example.invalid'),
  (current_setting('test.reader')::uuid,'reader@example.invalid'),
  (current_setting('test.other')::uuid,'other@example.invalid');

update auth.users set raw_app_meta_data='{"signup_age_tier":"seeker"}' where id in (current_setting('test.artist')::uuid,current_setting('test.reader')::uuid,current_setting('test.other')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.artist'),true);
do $$
declare
  artist uuid := auth.uid(); reader uuid := current_setting('test.reader')::uuid;
  other uuid := current_setting('test.other')::uuid; post uuid := gen_random_uuid(); private_post uuid := gen_random_uuid();
  original uuid := gen_random_uuid(); plain uuid := gen_random_uuid(); plain_post uuid := gen_random_uuid();
  legacy uuid := gen_random_uuid(); draft_id uuid := gen_random_uuid(); saved uuid; untouched uuid; copied_post uuid := gen_random_uuid();
  ink text := 'data:image/png;base64,iVBORw0KGgoINK123456789';
  line_art text := 'data:image/png;base64,iVBORw0KGgoSOURCE123456789';
  colored text := 'data:image/jpeg;base64,/9j/12345678901234567890';
  new_draft jsonb := jsonb_build_object('kind','draft','id',gen_random_uuid(),'bookId','uploaded-'||original,
    'page',0,'colorableTemplate',true,'art',colored,'thumbnail',colored,'title','Rain garden','tags','[]'::jsonb,
    'coverage',42,'drawing',jsonb_build_object('ink',ink,'fills',ink));
  publication jsonb := (new_draft - 'drawing') || jsonb_build_object('kind','post','id',post);
begin
  perform public.safari_add_uploaded_page(artist,original,line_art,120,120,new_draft);
  perform public.safari_publish_artwork(artist,publication,true);
  perform pg_temp.qualify_fixture(artist,post);
  perform public.safari_publish_artwork(artist,publication || jsonb_build_object('id',private_post),false);
  perform public.safari_add_uploaded_page(artist,plain,line_art,120,120,new_draft || jsonb_build_object('id',gen_random_uuid(),'bookId','uploaded-'||plain,'colorableTemplate',false));
  perform public.safari_publish_artwork(artist,publication || jsonb_build_object('id',plain_post,'bookId','uploaded-'||plain),true);
  perform public.safari_add_uploaded_page(artist,legacy,line_art,120,120,(new_draft - 'colorableTemplate') || jsonb_build_object('id',gen_random_uuid(),'bookId','uploaded-'||legacy));
  assert (select colorable_template is null from public.safari_uploaded_pages where id=legacy);
  assert public.safari_classify_uploaded_page(artist,legacy,true);
  assert public.safari_classify_uploaded_page(artist,legacy,false), 'reclassification changed immutable source';
  begin
    perform public.safari_save_color_this(artist,artist,post);
    raise exception 'Artist saved their own feed post';
  exception when no_data_found then null; end;
  begin
    perform public.safari_set_template_sharing(artist,plain_post,1,true);
    raise exception 'Plain coloring page was eligible';
  exception when invalid_parameter_value then null; end;
  perform set_config('request.jwt.claim.sub',reader::text,true);
  assert not exists(select from public.safari_shared_template(artist,plain_post));
  assert not (select template_eligible from public.safari_home_feed(artist) where id=plain_post);
  assert not (select allow_template from public.safari_home_feed(artist) where id=private_post);
  begin
    perform public.safari_save_color_this(reader,artist,private_post);
    raise exception 'Opt-out page saved';
  exception when no_data_found then null; end;
  saved := public.safari_save_color_this(reader,artist,post);
  assert saved=public.safari_save_color_this(reader,artist,post), 'repeat add made duplicate';
  assert (select count(*)=1 from public.safari_color_this_library);
  assert exists(select from public.safari_color_this_library where id=saved and image=line_art and color_this_title='Rain garden');
  assert not exists(select from public.safari_artworks), 'adding created a draft';
  assert not exists(select from public.safari_uploaded_pages where color_this_post is null), 'shelf item counted as own upload';
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert not exists(select from public.safari_color_this_library);
  begin
    perform public.safari_remove_color_this(reader,saved);
    raise exception 'Removed another artist’s page';
  exception when insufficient_privilege then null; end;
  untouched := public.safari_save_color_this(other,artist,post);
  perform set_config('request.jwt.claim.sub',reader::text,true);
  new_draft := new_draft || jsonb_build_object('id',draft_id,'bookId','uploaded-'||saved);
  perform public.safari_save_artworks_v3(reader,jsonb_build_array(new_draft));
  perform public.safari_publish_artwork(reader,(new_draft - 'drawing') || jsonb_build_object('id',copied_post,'kind','post'),true);
  assert (select template_eligible and is_remix from public.safari_home_feed(reader) where id=copied_post), 'remix did not link to the shared original';
  perform public.safari_remove_color_this(reader,saved);
  perform public.safari_remove_color_this(reader,saved);
  assert not exists(select from public.safari_color_this_library);
  assert exists(select from public.safari_project_original(reader,draft_id) where image=line_art);
  assert not exists(select from public.safari_uploaded_pages where id=saved), 'removed item still directly returned';
  assert saved=public.safari_save_color_this(reader,artist,post), 're-add lost drawing association';
  perform set_config('request.jwt.claim.sub',artist::text,true);
  perform public.safari_set_template_sharing(artist,post,1,false);
  perform public.safari_publish_artwork(artist,publication,true);
  assert not (select allow_template from public.safari_home_feed(artist) where id=post), 'publish retry undid opt-out';
  perform set_config('request.jwt.claim.sub',reader::text,true);
  assert not exists(select from public.safari_color_this_library), 'revoked page still available';
  assert not exists(select from public.safari_uploaded_pages where id=saved), 'revoked source returned directly';
  assert not exists(select from public.safari_shared_template(artist,post)), 'download still available';
  assert exists(select from public.safari_project_original(reader,draft_id) where image=line_art), 'draft lost its original';
  perform public.safari_save_artworks_v3(reader,jsonb_build_array(new_draft || jsonb_build_object('revision',1,'title','My progress')));
  begin
    perform public.safari_save_color_this(reader,artist,post);
    raise exception 'Re-added after opt-out';
  exception when no_data_found then null; end;
  begin
    perform public.safari_save_artworks_v3(reader,jsonb_build_array(new_draft || jsonb_build_object('id',gen_random_uuid())));
    raise exception 'Second unrelated draft created on revoked copy';
  exception when insufficient_privilege then null; end;
  perform public.safari_save_artworks_v3(reader,jsonb_build_array(new_draft || jsonb_build_object('revision',1,'title','Concurrent edit')));
  assert (select count(*)=2 from public.safari_artworks where kind='draft' and owner_id=reader), 'stale edit lost its conflict copy';
  perform public.safari_publish_artwork(reader,(new_draft - 'drawing') || jsonb_build_object(
    'kind','post','id',gen_random_uuid(),'art',colored || 'abc','sourceDraftId',draft_id),false);
  perform set_config('request.jwt.claim.sub',other::text,true);
  begin
    perform public.safari_save_artworks_v3(other,jsonb_build_array(new_draft || jsonb_build_object('id',gen_random_uuid(),'bookId','uploaded-'||untouched)));
    raise exception 'First draft could be opened after revocation';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  perform public.safari_set_template_sharing(artist,post,2,true);
  perform public.safari_manage_post(artist,post,3,'{"remove":true}');
  perform set_config('request.jwt.claim.sub',reader::text,true);
  assert not exists(select from public.safari_color_this_library), 'unpublished post still available';
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon','public.safari_save_color_this(uuid,uuid,uuid)','execute');
  assert not has_table_privilege('anon','public.safari_color_this_library','select');
end $$;
rollback;
