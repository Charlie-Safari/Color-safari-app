-- Run on a disposable migrated database only. Nothing is committed.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
select set_config('test.me',current_setting('request.jwt.claim.sub'),true);
select set_config('test.other',gen_random_uuid()::text,true);
select set_config('test.page',gen_random_uuid()::text,true);
select set_config('test.draft1',gen_random_uuid()::text,true);
select set_config('test.draft2',gen_random_uuid()::text,true);
insert into auth.users(id) values (auth.uid()),(current_setting('test.other')::uuid);
insert into safari_private.exchange_accounts(owner_id,plan,paid_until) values
  (auth.uid(),'cs-plus',statement_timestamp() + interval '1 day'),
  (current_setting('test.other')::uuid,'standard',null)
on conflict(owner_id) do update set plan=excluded.plan,paid_until=excluded.paid_until;
set local role authenticated;
do $$
declare
  me uuid := auth.uid(); other uuid := current_setting('test.other')::uuid;
  source_page uuid := current_setting('test.page')::uuid; invalid_page uuid := gen_random_uuid();
  picture text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  item jsonb := jsonb_build_object('id',current_setting('test.draft1')::uuid,'bookId','uploaded-'||source_page::text,'page',0,
    'kind','draft','art',picture,'thumbnail',picture,'coverage',42,
    'drawing',jsonb_build_object('ink',picture,'fills',picture));
begin
  begin
    perform public.safari_add_uploaded_page(other,gen_random_uuid(),picture,100,100,item);
    raise exception 'Cross-account upload allowed';
  exception when insufficient_privilege then null; end;
  -- Any bad first draft rolls back the source as well.
  begin
    perform public.safari_add_uploaded_page(me,invalid_page,picture,100,100,
      item || jsonb_build_object('bookId','uploaded-'||invalid_page::text,'drawing',null));
    raise exception 'Invalid initial draft accepted';
  exception when check_violation then null; end;
  assert not exists(select from public.safari_uploaded_pages where id=invalid_page);
  perform public.safari_add_uploaded_page(me,source_page,picture,100,100,item);
  -- A lost response is safe to retry without a second source or first draft.
  perform public.safari_add_uploaded_page(me,source_page,picture,100,100,item);
  assert (select count(*) from public.safari_artworks where book_id='uploaded-'||source_page::text)=1;
  perform public.safari_save_artworks_v3(me,jsonb_build_array(item || jsonb_build_object('id',current_setting('test.draft2')::uuid)));
  begin
    perform public.safari_save_artworks_v3(me,jsonb_build_array(item || jsonb_build_object(
      'id',gen_random_uuid(),'kind','post','bookId','uploaded-' || invalid_page,'drawing',null)));
    raise exception 'Missing source accepted as an uploaded page.';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
update safari_private.exchange_accounts set plan='standard',paid_until=null where owner_id=auth.uid();
set local role authenticated;
do $$
declare picture text := 'data:image/png;base64,iVBORw0KGgobbbbbbb';
  newpage uuid := gen_random_uuid();
  item jsonb := jsonb_build_object('id',gen_random_uuid(),'bookId','uploaded-'||newpage::text,'page',0,
    'kind','draft','art',picture,'thumbnail',picture,'coverage',0,
    'drawing',jsonb_build_object('ink',picture,'fills',picture));
begin
  assert exists(select from public.safari_uploaded_pages where id=current_setting('test.page')::uuid);
  perform public.safari_add_uploaded_page(auth.uid(),newpage,picture,100,100,item);
  assert exists(select from public.safari_uploaded_pages where owner_id=auth.uid() and id=newpage);
  assert exists(select from public.safari_artworks where owner_id=auth.uid() and id=(item->>'id')::uuid);
end;
$$;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
do $$ begin
  assert not exists(select from public.safari_uploaded_pages where id=current_setting('test.page')::uuid);
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.me'),true);
do $$ begin
  perform public.safari_delete_project(auth.uid(),current_setting('test.draft1')::uuid,1);
  assert exists(select from public.safari_uploaded_pages where id=current_setting('test.page')::uuid);
  perform public.safari_delete_project(auth.uid(),current_setting('test.draft2')::uuid,1);
  assert not exists(select from public.safari_uploaded_pages where id=current_setting('test.page')::uuid);
end $$;
reset role;
rollback;
