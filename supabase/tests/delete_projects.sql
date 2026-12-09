-- Run only on a disposable migrated database. The test transaction rolls back.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
select set_config('test.other',gen_random_uuid()::text,true);
insert into auth.users(id) values(auth.uid()),(current_setting('test.other')::uuid);
set local role authenticated;
do $$
declare
  artist uuid := current_setting('request.jwt.claim.sub')::uuid;
  other_artist uuid := current_setting('test.other')::uuid;
  draft uuid := gen_random_uuid();
  post uuid := gen_random_uuid();
  picture text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  item jsonb := jsonb_build_object('id',draft,'bookId','blank-canvas','page',0,'kind','draft',
    'art',picture,'thumbnail',picture,'coverage',42,'drawing',jsonb_build_object('ink',picture,'fills',picture));
begin
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(item));
  perform public.safari_save_artworks_v3(artist,jsonb_build_array(item || jsonb_build_object('id',post,'kind','post','coverage',100,'drawing',null)));
  begin
    perform public.safari_delete_project(other_artist,draft,1);
    raise exception 'Other owner allowed.';
  exception when insufficient_privilege then null; end;
  begin
    perform public.safari_delete_project(artist,post,1);
    raise exception 'Post deletion allowed.';
  exception when no_data_found then null; end;
  begin
    perform public.safari_delete_project(artist,draft,2);
    raise exception 'Wrong revision allowed.';
  exception when serialization_failure then null; end;
  perform public.safari_delete_project(artist,draft,1);
  assert not exists(select from public.safari_artworks where owner_id=artist and id=draft);
  assert exists(select from public.safari_artworks where owner_id=artist and id=post);
  begin
    perform public.safari_save_artworks_v3(artist,jsonb_build_array(item));
    raise exception 'Deleted draft revived.';
  exception when no_data_found then null; end;
end;
$$;
reset role;
rollback;
