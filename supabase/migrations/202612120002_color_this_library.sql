begin;

alter table public.safari_uploaded_pages
  add column colorable_template boolean,
  add column color_this_author uuid,
  add column color_this_post uuid,
  add column color_this_title text,
  add column color_this_saved_at timestamptz,
  add constraint color_this_copy_fields check (
    (color_this_author is null and color_this_post is null and color_this_title is null and color_this_saved_at is null)
    or (color_this_author is not null and color_this_author <> owner_id and color_this_post is not null
        and color_this_title is not null and colorable_template is false)
  );
-- Preserve the two previously opted-in Harmony 111 sources verified as monochrome outline art.
update public.safari_uploaded_pages s set colorable_template=true
where s.owner_id='b590b13a-293c-448a-b26a-ea2fe8a9c09e'
  and s.id in ('6dcf8e07-8a89-4666-b38e-737674fb873b','56805a9c-9b32-426c-8be2-d980bddba26b')
  and exists(select from public.safari_artworks a where a.owner_id=s.owner_id and a.book_id='uploaded-' || s.id::text
             and a.kind='post' and a.post_removed_at is null and a.allow_template);

create unique index safari_color_this_one_copy on public.safari_uploaded_pages(owner_id,color_this_author,color_this_post)
  where color_this_post is not null;
create index safari_color_this_shelf_order on public.safari_uploaded_pages(owner_id,color_this_saved_at desc,id)
  where color_this_saved_at is not null;

-- Classify the artist's original once. Older clients leave this null until the owner reopens it.
create function public.safari_classify_uploaded_page(p_owner uuid,p_id uuid,p_colorable boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare classified boolean;
begin
  perform safari_private.check_owner(p_owner);
  if p_colorable is null then raise exception 'An image classification is required.' using errcode='22023'; end if;
  update public.safari_uploaded_pages set colorable_template = p_colorable
  where owner_id=p_owner and id=p_id and color_this_post is null and colorable_template is null;
  select colorable_template into classified from public.safari_uploaded_pages
  where owner_id=p_owner and id=p_id and color_this_post is null;
  if not found then raise exception 'Original unavailable.' using errcode='P0002'; end if;
  return classified;
end;
$$;

create or replace function public.safari_add_uploaded_page(p_owner uuid,p_id uuid,p_image text,p_width integer,p_height integer,p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare source public.safari_uploaded_pages;
begin
  perform safari_private.check_owner(p_owner);
  if p_id is null or jsonb_typeof(p_item) is distinct from 'object' or
     p_item->>'bookId' is distinct from ('uploaded-' || p_id::text) or
     p_item->>'kind' is distinct from 'draft' or p_item->>'page' is distinct from '0' or
     (p_item ? 'colorableTemplate' and jsonb_typeof(p_item->'colorableTemplate') <> 'boolean') then
    raise exception 'Invalid uploaded draft.' using errcode='22023';
  end if;
  insert into public.safari_uploaded_pages(owner_id,id,image,width,height,colorable_template)
    values(p_owner,p_id,p_image,p_width,p_height,(p_item->>'colorableTemplate')::boolean)
    on conflict(owner_id,id) do nothing;
  select * into strict source from public.safari_uploaded_pages where owner_id=p_owner and id=p_id for key share;
  if source.color_this_post is not null or (source.image,source.width,source.height) is distinct from (p_image,p_width,p_height) then
    raise exception 'The uploaded page does not match.' using errcode='22023';
  end if;
  return public.safari_save_artworks_v3(p_owner,jsonb_build_array(p_item));
end;
$$;

-- A copy is never itself a shareable source. Every source lookup must find the original live post.
create view safari_private.color_this_sources as
select a.owner_id,a.id as post_id,a.allow_template,s.id as source_id,s.image,s.width,s.height,
  coalesce(nullif(btrim(coalesce(a.post_caption,a.title)),''),'Shared coloring page') as title
from public.safari_artworks a
join public.safari_uploaded_pages s on s.owner_id=a.owner_id and a.book_id='uploaded-' || s.id::text
join auth.users u on u.id=a.owner_id and u.is_anonymous is not true
where a.kind='post' and a.post_removed_at is null and s.color_this_post is null and s.colorable_template;
revoke all on safari_private.color_this_sources from public,anon,authenticated,service_role;

create function safari_private.color_this_available(p_author uuid,p_post uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select from safari_private.color_this_sources s where s.owner_id=p_author and s.post_id=p_post and s.allow_template)
    and exists(select from auth.users where id=auth.uid() and is_anonymous is not true);
$$;
revoke all on function safari_private.color_this_available(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function safari_private.color_this_available(uuid,uuid) to authenticated;

alter policy read_own_uploaded_pages on public.safari_uploaded_pages using (owner_id=(select auth.uid()) and (
  color_this_post is null or (color_this_saved_at is not null and safari_private.color_this_available(color_this_author,color_this_post))
));

create view public.safari_color_this_library with (security_invoker=true) as
select owner_id,id,image,width,height,color_this_title,color_this_saved_at
from public.safari_uploaded_pages where color_this_saved_at is not null;
revoke all on public.safari_color_this_library from public,anon,authenticated,service_role;
grant select on public.safari_color_this_library to authenticated;

create or replace function public.safari_shared_template(p_author uuid,p_post uuid)
returns table(image text,width integer,height integer)
language sql stable security definer set search_path = '' as $$
  select s.image,s.width,s.height from safari_private.color_this_sources s
  where s.owner_id=p_author and s.post_id=p_post and s.allow_template
    and exists(select from auth.users where id=auth.uid() and is_anonymous is not true);
$$;

create function public.safari_save_color_this(p_owner uuid,p_author uuid,p_post uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare copy_id uuid;
begin
  perform safari_private.check_owner(p_owner);
  insert into public.safari_uploaded_pages as copy
    (owner_id,id,image,width,height,color_this_author,color_this_post,color_this_title,color_this_saved_at,colorable_template)
  select p_owner,gen_random_uuid(),s.image,s.width,s.height,p_author,p_post,s.title,statement_timestamp(),false
  from safari_private.color_this_sources s
  where s.owner_id=p_author and s.post_id=p_post and s.allow_template and p_owner <> p_author
    and exists(select from auth.users where id=p_owner and is_anonymous is not true)
  on conflict(owner_id,color_this_author,color_this_post) where color_this_post is not null
  do update set color_this_saved_at=coalesce(copy.color_this_saved_at,excluded.color_this_saved_at)
  returning id into copy_id;
  if not found then raise exception 'This page is unavailable to color.' using errcode='P0002'; end if;
  return copy_id;
end;
$$;

-- Removing the shelf entry retains the immutable base under any existing drawings.
create function public.safari_remove_color_this(p_owner uuid,p_page uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  update public.safari_uploaded_pages set color_this_saved_at=null
    where owner_id=p_owner and id=p_page and color_this_post is not null and color_this_saved_at is not null;
end;
$$;

-- After an artist withdraws the template, their readers may still resume a drawing they already made.
create function public.safari_project_original(p_owner uuid,p_project uuid)
returns table(image text,width integer,height integer,colorable_template boolean,color_this_post uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  return query select s.image,s.width,s.height,s.colorable_template,s.color_this_post
    from public.safari_artworks a join public.safari_uploaded_pages s on s.owner_id=a.owner_id and a.book_id='uploaded-' || s.id::text
    where a.owner_id=p_owner and a.id=p_project and a.kind='draft';
end;
$$;

-- Check the caller's original draft ID before the save routine resolves a stale edit to its conflict copy.
-- This covers ordinary saves, publication and legacy import without exposing the blank through a manufactured draft.
alter function safari_private.make_art(uuid,jsonb,boolean) rename to parse_artwork;
create function safari_private.make_art(p_owner uuid,item jsonb,importing boolean)
returns public.safari_artworks language plpgsql set search_path = '' as $$
declare
  art public.safari_artworks;
  copied_author uuid; copied_post uuid; saved_at timestamptz;
begin
  art := safari_private.parse_artwork(p_owner,item,importing);
  if art.book_id not like 'uploaded-%' then return art; end if;
  select s.color_this_author,s.color_this_post,s.color_this_saved_at into copied_author,copied_post,saved_at
    from public.safari_uploaded_pages s where s.owner_id=p_owner and 'uploaded-' || s.id::text=art.book_id
    for key share;
  if copied_post is null or (saved_at is not null and safari_private.color_this_available(copied_author,copied_post)) then return art; end if;
  if exists(select from public.safari_artworks a where a.owner_id=p_owner and a.book_id=art.book_id
      and a.id=art.id and a.kind=art.kind) then return art; end if;
  if art.kind='post' and exists(select from public.safari_artworks a where a.owner_id=p_owner and a.book_id=art.book_id
      and a.kind='draft' and (a.id::text=item->>'sourceDraftId' or a.art=art.art)) then return art; end if;
  raise exception 'This coloring page is no longer shared.' using errcode='42501';
end;
$$;
revoke all on function safari_private.make_art(uuid,jsonb,boolean),safari_private.parse_artwork(uuid,jsonb,boolean)
  from public,anon,authenticated,service_role;

-- Initialize the post's share choice once. Retrying a publication must never undo a later opt-out.
create or replace function public.safari_publish_artwork(p_owner uuid,p_item jsonb,p_allow_template boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; saved_post uuid;
begin
  perform safari_private.check_owner(p_owner);
  if jsonb_typeof(p_item) is distinct from 'object' or p_item->>'kind' is distinct from 'post' or p_allow_template is null then
    raise exception 'Invalid post.' using errcode='22023';
  end if;
  result := public.safari_save_artworks_v3(p_owner,jsonb_build_array(p_item));
  saved_post := (result->0->>'id')::uuid;
  update public.safari_artworks a
    set allow_template=p_allow_template and exists(select from safari_private.color_this_sources s where s.owner_id=p_owner and s.post_id=saved_post)
    where a.owner_id=p_owner and a.id=saved_post and a.kind='post' and a.post_removed_at is null and a.allow_template is null;
  if not exists(select from public.safari_artworks a where a.owner_id=p_owner and a.id=saved_post and a.kind='post' and a.post_removed_at is null) then
    raise exception 'Post unavailable.' using errcode='P0002';
  end if;
  return result;
end;
$$;

create function public.safari_set_template_sharing(p_owner uuid,p_post uuid,p_revision integer,p_allow_template boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  perform safari_private.check_owner(p_owner);
  select revision into current_revision from public.safari_artworks
    where owner_id=p_owner and id=p_post and kind='post' and post_removed_at is null for update;
  if not found then raise exception 'Post unavailable.' using errcode='P0002'; end if;
  if current_revision is distinct from p_revision then raise exception 'This post changed. Refresh and try again.' using errcode='40001'; end if;
  if p_allow_template is null or (p_allow_template and not exists(
    select from safari_private.color_this_sources where owner_id=p_owner and post_id=p_post)) then
    raise exception 'Only an original outline coloring page can be shared.' using errcode='22023';
  end if;
  update public.safari_artworks set allow_template=p_allow_template,revision=revision+1
    where owner_id=p_owner and id=p_post and allow_template is distinct from p_allow_template;
end;
$$;

drop function public.safari_home_feed(uuid,bigint,uuid,uuid,integer);
create function public.safari_home_feed(p_author uuid default null,p_before_updated bigint default null,
  p_before_owner uuid default null,p_before_id uuid default null,p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,
  allow_template boolean,template_eligible boolean)
language sql stable security definer set search_path = '' as $$
  select p.owner_id,p.id,p.updated,p.revision,p.coverage,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,coalesce(s.allow_template,false),s.post_id is not null
  from safari_private.home_posts p
  left join safari_private.color_this_sources s on s.owner_id=p.owner_id and s.post_id=p.id
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

revoke all on function public.safari_classify_uploaded_page(uuid,uuid,boolean),
  public.safari_save_color_this(uuid,uuid,uuid),public.safari_remove_color_this(uuid,uuid),public.safari_project_original(uuid,uuid),
  public.safari_set_template_sharing(uuid,uuid,integer,boolean),public.safari_home_feed(uuid,bigint,uuid,uuid,integer)
  from public,anon,authenticated,service_role;
grant execute on function public.safari_classify_uploaded_page(uuid,uuid,boolean),
  public.safari_save_color_this(uuid,uuid,uuid),public.safari_remove_color_this(uuid,uuid),public.safari_project_original(uuid,uuid),
  public.safari_set_template_sharing(uuid,uuid,integer,boolean),public.safari_home_feed(uuid,bigint,uuid,uuid,integer) to authenticated;

notify pgrst,'reload schema';
commit;
