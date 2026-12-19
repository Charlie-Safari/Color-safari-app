-- Audience boundaries, subscribers, private Posts and reaction notifications, on a disposable database.
begin;
create function pg_temp.qualify_fixture(p_author uuid,p_post uuid) returns void
language sql security definer set search_path='' as $$
  insert into safari_private.popular_color_posts(author_id,post_id) values(p_author,p_post);
$$;
create temp table fixture(name text primary key,artist uuid default gen_random_uuid(),post uuid default gen_random_uuid(),
  tier text,admin boolean default false);
insert into fixture(name,tier,admin) values
  ('child','kinder',false),('tween','explorer',false),('teen','adventurer',false),
  ('adult','seeker',false),('guide1','guide',false),('guide2','guide',false),('legacy',null,false),('admin','seeker',true),('impersonator','seeker',false);
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data)
  select artist,name || '@example.invalid',jsonb_build_object('signup_age_tier',tier),
    case when name='impersonator' then '{"username":"the-jellyfish","signup_age_tier":"explorer","feed_admin":true}'::jsonb
      else jsonb_build_object('username',name,'signup_age_tier','seeker') end from fixture;
insert into safari_private.feed_admins select artist from fixture where admin;
insert into safari_private.exchange_accounts(owner_id,plan,paid_until)
  select artist,case when name='teen' then 'explorer' else 'cs-plus' end,
    statement_timestamp() + case when name='tween' then interval '-1 day' else interval '1 day' end
  from fixture where name in ('teen','adult','tween')
  on conflict(owner_id) do update set plan=excluded.plan,paid_until=excluded.paid_until;
grant select on fixture to authenticated;
set local role authenticated;
do $$
declare a record; v record; expected boolean; f record; n record; p record;
  pic text:='data:image/jpeg;base64,/9j/12345678901234567890';
  blank text:='data:image/png;base64,iVBORw0KGgoSOURCE123456789';
  kid uuid; adult uuid; admin uuid; teen uuid; child_post uuid; adult_post uuid;
  source uuid:=gen_random_uuid(); source_post uuid:=gen_random_uuid(); remix_post uuid:=gen_random_uuid(); copy uuid;
  item jsonb; latest_id bigint; child_first_id bigint; published jsonb;
begin
  for a in select * from fixture loop
    perform set_config('request.jwt.claim.sub',a.artist::text,true);
    perform public.safari_save_artworks_v3(a.artist,jsonb_build_array(jsonb_build_object('id',a.post,'kind','post',
      'bookId','blank-canvas','page',0,'art',pic,'thumbnail',pic,'title',a.name)));
  end loop;
  for v in select * from fixture loop
    perform set_config('request.jwt.claim.sub',v.artist::text,true);
    for a in select * from fixture loop
      expected:=v.name=a.name or v.admin or a.admin or coalesce(
        case when v.tier in ('kinder','explorer') then a.tier in ('kinder','explorer')
          when v.tier in ('adventurer','seeker') then true
          when v.tier='guide' then a.tier='guide' end,false);
      assert exists(select from public.safari_home_feed(a.artist) where id=a.post)=expected,
        v.name || ' viewing feed of ' || a.name;
      assert exists(select from public.safari_home_post(a.artist,a.post))=expected,
        v.name || ' opening post of ' || a.name;
    end loop;
    assert (select count(*)=1 from public.safari_my_posts()) and
      exists(select from public.safari_my_posts() where id=v.post), 'owner list';
  end loop;
  select artist,post into kid,child_post from fixture where name='child';
  select artist,post into adult,adult_post from fixture where name='adult';
  select artist into teen from fixture where name='teen';
  select artist into admin from fixture where name='admin';
  perform set_config('request.jwt.claim.sub',admin::text,true);
  for a in select * from fixture loop
    select * into strict f from public.safari_home_feed(a.artist) where id=a.post;
    assert f.author_subscriber=(a.name in ('adult','teen')),'subscription flags';
    assert f.author_plus=(a.name='adult'),'CS+ star';
    assert not (to_jsonb(f) ?| array['like_count','raw_app_meta_data','signup_age_tier','admin','feed_admin']),'private feed fields';
  end loop;

  perform set_config('request.jwt.claim.sub',kid::text,true);
  begin
    perform public.safari_react_to_post(adult,adult_post,'heart');
    raise exception 'Hidden post took a reaction.';
  exception when raise_exception then assert sqlerrm='Post unavailable.'; end;
  perform set_config('request.jwt.claim.sub',adult::text,true);
  perform public.safari_react_to_post(kid,child_post,'heart');
  perform public.safari_react_to_post(kid,child_post,'heart');
  perform public.safari_react_to_post(kid,child_post,null);
  assert not exists(select from public.safari_my_notifications()), 'viewer received artist notification';
  assert (public.safari_artist_progress()->>'reaction')::int=1;
  perform set_config('request.jwt.claim.sub',kid::text,true);
  begin
    perform public.safari_save_artworks_v3(kid,jsonb_build_array(jsonb_build_object('id',child_post,'kind','post',
      'bookId','blank-canvas','page',0,'art',pic,'thumbnail',pic,'title','Edited with an older app')));
    raise exception 'Saving a changed post forked a new published copy.';
  exception when invalid_parameter_value then null; end;
  assert (select count(*)=1 from public.safari_my_posts());
  perform public.safari_react_to_post(kid,child_post,'heart');
  assert (select like_count=1 from public.safari_my_posts() where id=child_post),'like from self or duplicate counted';
  select * into strict n from public.safari_my_notifications();
  child_first_id:=n.id;
  assert n.kind='reaction' and n.post_id=child_post and n.emotion='heart' and n.post_title='child' and n.read_at is null;
  assert not to_jsonb(n) ?| array['author_id','actor_id','actor_name','email','like_count'];
  perform set_config('request.jwt.claim.sub',teen::text,true);
  perform public.safari_read_notifications(child_first_id);
  perform public.safari_react_to_post(kid,child_post,'star');
  perform set_config('request.jwt.claim.sub',kid::text,true);
  select id into strict latest_id from public.safari_my_notifications(null,1);
  assert latest_id>child_first_id and (select count(*)=2 from public.safari_my_notifications());
  assert (select id=child_first_id and read_at is null from public.safari_my_notifications(latest_id,1));
  perform public.safari_read_notifications(child_first_id);
  assert (select count(*)=1 from public.safari_my_notifications() where read_at is not null);
  perform set_config('request.jwt.claim.sub',adult::text,true);
  perform public.safari_react_to_post(kid,child_post,'look'); -- pre-update installed app
  perform public.safari_react_to_post(kid,child_post,'rainbow');
  perform set_config('request.jwt.claim.sub',kid::text,true);
  assert (select count(*)=2 from public.safari_my_notifications());
  assert exists(select from public.safari_my_notifications() where id=child_first_id and emotion='rainbow' and read_at is not null);
  assert (select like_count=0 from public.safari_my_posts() where id=child_post);
  perform public.safari_manage_post(kid,child_post,1,'{"remove":true}');
  assert not exists(select from public.safari_my_notifications()) and not exists(select from public.safari_my_posts());
  assert exists(select from public.safari_artworks where id=child_post and art=pic);

  -- An admin remix has a public-facing post, but its adult original cannot be
  -- used to expose a gated author, download, or shelf entry to a child.
  perform set_config('request.jwt.claim.sub',adult::text,true);
  item:=jsonb_build_object('kind','draft','id',source,'bookId','uploaded-'||source,'page',0,
    'colorableTemplate',true,'art',blank,'thumbnail',blank,'title','Outline','originalTitle','Outline',
    'drawing',jsonb_build_object('ink',blank,'fills',blank));
  perform public.safari_add_uploaded_page(adult,source,blank,100,90,item);
  published:=(item-'drawing'-'originalTitle')||jsonb_build_object('id',source_post,'kind','post','art',pic,'thumbnail',pic);
  perform public.safari_publish_artwork(adult,published,true);
  perform pg_temp.qualify_fixture(adult,source_post);
  perform set_config('request.jwt.claim.sub',admin::text,true);
  copy:=public.safari_save_color_this(admin,adult,source_post);
  perform public.safari_publish_artwork(admin,published||jsonb_build_object('id',remix_post,'bookId','uploaded-'||copy),true);
  perform pg_temp.qualify_fixture(admin,remix_post);
  perform set_config('request.jwt.claim.sub',kid::text,true);
  assert not exists(select from public.safari_shared_template(adult,source_post));
  assert exists(select from public.safari_home_post(admin,remix_post) where art=pic and not allow_template and original_owner_id is null);
  assert not exists(select from public.safari_shared_template(admin,remix_post));
  begin
    perform public.safari_save_color_this(kid,admin,remix_post);
    raise exception 'Child saved restricted original from admin post';
  exception when no_data_found then null; end;
  perform set_config('request.jwt.claim.sub',teen::text,true);
  assert exists(select from public.safari_home_post(admin,remix_post) where original_owner_id=adult and original_author_subscriber and allow_template);
  assert exists(select from public.safari_shared_template(admin,remix_post) where image=blank);
end $$;
reset role;
do $$ begin
  assert not has_table_privilege('authenticated','safari_private.feed_admins','select,insert,update');
  assert not has_function_privilege('authenticated','safari_private.feed_allows(uuid)','execute');
  assert not has_function_privilege('anon','public.safari_my_notifications(bigint,integer)','execute');
  assert not has_function_privilege('anon','public.safari_my_posts(bigint,uuid,integer)','execute');
end $$;
rollback;
