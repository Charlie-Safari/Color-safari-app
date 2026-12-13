begin;

-- Keep the name on the blank source, independently of editable drafts and captions.
alter table public.safari_uploaded_pages add column original_title text;
update public.safari_uploaded_pages s set original_title=coalesce((
  select case when a.title ~ '[^[:space:]]' then btrim(a.title) else left(btrim(a.post_caption),80) end
  from public.safari_artworks a where a.owner_id=s.owner_id and a.book_id='uploaded-' || s.id::text
    and (a.title ~ '[^[:space:]]' or a.post_caption ~ '[^[:space:]]')
  order by (a.kind='post') desc, a.updated, a.id limit 1
), 'My coloring page') where s.color_this_post is null;
alter table public.safari_uploaded_pages add constraint safari_uploaded_origin_title check (
  (color_this_post is null and original_title is not null and char_length(original_title) between 1 and 80
    and original_title ~ '[^[:space:]]') or (color_this_post is not null and original_title is null)
);

create or replace function public.safari_add_uploaded_page(p_owner uuid,p_id uuid,p_image text,p_width integer,p_height integer,p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare source public.safari_uploaded_pages; chosen_title text; created boolean; prior_draft record;
begin
  perform safari_private.check_owner(p_owner);
  if p_id is null or jsonb_typeof(p_item) is distinct from 'object' or
     p_item->>'bookId' is distinct from ('uploaded-' || p_id::text) or
     p_item->>'kind' is distinct from 'draft' or p_item->>'page' is distinct from '0' or
     (p_item ? 'colorableTemplate' and jsonb_typeof(p_item->'colorableTemplate') <> 'boolean') then
    raise exception 'Invalid uploaded draft.' using errcode='22023';
  end if;
  if p_item ? 'originalTitle' then
    chosen_title := btrim(p_item->>'originalTitle');
    if jsonb_typeof(p_item->'originalTitle') is distinct from 'string' or chosen_title !~ '[^[:space:]]'
        or char_length(chosen_title)>80 then
      raise exception 'Give your original a title of up to 80 characters.' using errcode='22023';
    end if;
  else
    -- Installed clients released before titles were required can still save their pages.
    chosen_title := case when p_item->>'title' ~ '[^[:space:]]' then btrim(p_item->>'title') else 'My coloring page' end;
  end if;
  insert into public.safari_uploaded_pages(owner_id,id,image,width,height,colorable_template,original_title)
    values(p_owner,p_id,p_image,p_width,p_height,(p_item->>'colorableTemplate')::boolean,chosen_title)
    on conflict(owner_id,id) do nothing;
  created := found;
  select * into strict source from public.safari_uploaded_pages where owner_id=p_owner and id=p_id for key share;
  if source.color_this_post is not null or (source.image,source.width,source.height) is distinct from (p_image,p_width,p_height)
     or (p_item ? 'originalTitle' and source.original_title <> chosen_title) then
    raise exception 'This upload already has a different original.' using errcode='22023';
  end if;
  if not created and p_item ? 'originalTitle' then
    -- The acknowledgement may have been lost before a later session colored the draft.
    select id,page,updated,revision into prior_draft from public.safari_artworks
      where owner_id=p_owner and id=(p_item->>'id')::uuid and book_id=p_item->>'bookId' and kind='draft';
    if found then
      return jsonb_build_array(jsonb_build_object('id',prior_draft.id,'page',prior_draft.page,'updated',prior_draft.updated,
        'revision',prior_draft.revision,'forked',false));
    end if;
  end if;
  return public.safari_save_artworks_v3(p_owner,jsonb_build_array(p_item));
end;
$$;

-- The stored provenance of a shelf copy is always a grant from the original artist.
-- A remix can point people back to that grant, but cannot authorize the original on its own.
create view safari_private.my_page_lineage as
select s.owner_id,s.id,coalesce(s.color_this_author,s.owner_id) as original_owner_id,
  case when s.color_this_post is null then s.id else original.id end as original_id,
  coalesce(s.original_title,original.original_title,s.color_this_title) as original_title,
  coalesce(nullif(btrim(profile.display_name),''),nullif(left(btrim(u.raw_user_meta_data->>'username'),40),''),'Safari artist') as original_author_name,
  case when u.raw_user_meta_data->>'username_color' ~ '^#[0-9a-fA-F]{6}$' then u.raw_user_meta_data->>'username_color' end as original_author_color,
  s.color_this_post is not null as is_remix,s.color_this_post as grant_post,
  case when s.color_this_post is null then s.colorable_template is true
       else origin_post.post_removed_at is null and origin_post.allow_template is true and original.colorable_template is true end as template_eligible
from public.safari_uploaded_pages s
left join public.safari_artworks origin_post on (origin_post.owner_id,origin_post.id)=(s.color_this_author,s.color_this_post) and origin_post.kind='post'
left join public.safari_uploaded_pages original on original.owner_id=origin_post.owner_id
  and origin_post.book_id='uploaded-' || original.id::text and original.color_this_post is null
left join auth.users u on u.id=coalesce(s.color_this_author,s.owner_id)
left join public.safari_artists profile on profile.owner_id=u.id;
revoke all on safari_private.my_page_lineage from public,anon,authenticated,service_role;

update public.safari_uploaded_pages s set color_this_title=l.original_title
from safari_private.my_page_lineage l where (s.owner_id,s.id)=(l.owner_id,l.id) and l.is_remix
  and s.color_this_title is distinct from l.original_title;

create or replace view safari_private.color_this_sources as
select a.owner_id,a.id as post_id,a.allow_template,b.id as source_id,b.image,b.width,b.height,l.original_title as title,
  l.original_owner_id,coalesce(l.grant_post,a.id) as grant_post
from public.safari_artworks a
join safari_private.my_page_lineage l on l.owner_id=a.owner_id and a.book_id='uploaded-' || l.id::text
join public.safari_uploaded_pages b on (b.owner_id,b.id)=(l.original_owner_id,l.original_id)
join auth.users u on u.id=a.owner_id and u.is_anonymous is not true
join auth.users original_user on original_user.id=l.original_owner_id and original_user.is_anonymous is not true
where a.kind='post' and a.post_removed_at is null and l.template_eligible;

create or replace function public.safari_save_color_this(p_owner uuid,p_author uuid,p_post uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare copy_id uuid;
begin
  perform safari_private.check_owner(p_owner);
  insert into public.safari_uploaded_pages as copy
    (owner_id,id,image,width,height,color_this_author,color_this_post,color_this_title,color_this_saved_at,colorable_template)
  select p_owner,gen_random_uuid(),s.image,s.width,s.height,s.original_owner_id,s.grant_post,s.title,statement_timestamp(),false
  from safari_private.color_this_sources s
  where s.owner_id=p_author and s.post_id=p_post and s.allow_template and p_owner <> s.original_owner_id
    and exists(select from auth.users where id=p_owner and is_anonymous is not true)
  on conflict(owner_id,color_this_author,color_this_post) where color_this_post is not null
  do update set color_this_saved_at=coalesce(copy.color_this_saved_at,excluded.color_this_saved_at)
  returning id into copy_id;
  if not found then raise exception 'This page is unavailable to color.' using errcode='P0002'; end if;
  return copy_id;
end;
$$;

create function public.safari_gallery_page_sources(p_owner uuid,p_ids uuid[])
returns table(id uuid,original_title text,original_owner_id uuid,original_author_name text,is_remix boolean,
  original_author_color text,template_eligible boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  return query select l.id,l.original_title,l.original_owner_id,l.original_author_name,l.is_remix,l.original_author_color,l.template_eligible
    from safari_private.my_page_lineage l where l.owner_id=p_owner and l.id=any(p_ids);
end;
$$;

-- Project the same attribution and live permission for a feed card and its expanded preview.
create view safari_private.published_page_credits as
select a.owner_id,a.id,coalesce(l.template_eligible and a.allow_template,false) as allow_template,
  coalesce(l.template_eligible,false) as template_eligible,l.original_title,l.original_owner_id,
  l.original_author_name,coalesce(l.is_remix,false) as is_remix,l.original_id,l.original_author_color
from public.safari_artworks a
left join safari_private.my_page_lineage l on l.owner_id=a.owner_id and a.book_id='uploaded-' || l.id::text
where a.kind='post' and a.post_removed_at is null;
revoke all on safari_private.published_page_credits from public,anon,authenticated,service_role;

drop function public.safari_home_post(uuid,uuid);
create function public.safari_home_post(p_author uuid,p_post uuid)
returns table(art text,caption text,tags text[],allow_template boolean,template_eligible boolean,original_title text,
  original_owner_id uuid,original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text)
language sql stable security definer set search_path = '' as $$
  select p.art,p.caption,p.tags,c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,
    c.original_author_name,c.is_remix,case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color
  from safari_private.home_posts p join safari_private.published_page_credits c on (p.owner_id,p.id)=(c.owner_id,c.id)
  where p.owner_id=p_author and p.id=p_post and exists(select from auth.users where id=auth.uid() and is_anonymous is not true);
$$;

drop function public.safari_home_feed(uuid,bigint,uuid,uuid,integer);
create function public.safari_home_feed(p_author uuid default null,p_before_updated bigint default null,
  p_before_owner uuid default null,p_before_id uuid default null,p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,
  allow_template boolean,template_eligible boolean,original_title text,original_owner_id uuid,
  original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text)
language sql stable security definer set search_path = '' as $$
  select p.owner_id,p.id,p.updated,p.revision,null::smallint,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,
    c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,c.original_author_name,c.is_remix,
    case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color
  from safari_private.home_posts p join safari_private.published_page_credits c on (p.owner_id,p.id)=(c.owner_id,c.id)
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;
revoke all on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer), public.safari_gallery_page_sources(uuid,uuid[]), public.safari_home_post(uuid,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer), public.safari_gallery_page_sources(uuid,uuid[]), public.safari_home_post(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
