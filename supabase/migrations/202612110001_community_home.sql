begin;

-- Couple the legacy visibility boundary to the publication rule change.
lock table public.safari_artworks in share row exclusive mode;

-- Older versions showed only measured, complete posts on Home. Stay within
-- that audience decision for historical rows, including old private imports.
update public.safari_artworks set post_removed_at = statement_timestamp()
where kind = 'post' and post_removed_at is null and coverage is distinct from 100;

alter table safari_private.reactions add column author_id uuid;
update safari_private.reactions set author_id = owner_id;
alter table safari_private.reactions alter column author_id set not null,
  drop constraint reactions_owner_id_post_id_fkey, drop constraint reactions_pkey,
  add primary key (owner_id, author_id, post_id),
  add foreign key (owner_id) references auth.users(id) on delete cascade,
  add foreign key (author_id, post_id) references public.safari_artworks(owner_id, id) on delete cascade;
create index safari_reactions_by_post on safari_private.reactions(author_id,post_id);
create index safari_home_posts_by_date on public.safari_artworks(updated desc,owner_id desc,id desc)
  where kind = 'post' and post_removed_at is null;

create or replace function safari_private.make_art(p_owner uuid, item jsonb, importing boolean)
returns public.safari_artworks language plpgsql set search_path = '' as $$
declare art public.safari_artworks;
begin
  art.owner_id := p_owner;
  art.id := (item->>'id')::uuid;
  art.kind := item->>'kind';
  if art.kind = 'post' then
    -- Every save RPC uses this constructor. Coverage measures progress independently of sharing.
    if jsonb_typeof(item->'coverage') = 'number' and (item->>'coverage') ~ '^(100|[1-9]?[0-9])$' then
      art.coverage := (item->>'coverage')::smallint;
    end if;
    if importing then
      -- Transferring an old archive must not publish private work.
      art.post_removed_at := statement_timestamp();
    elsif art.coverage is null then
      raise exception 'Specify coloring coverage between 0 and 100.' using errcode = '22023';
    end if;
  end if;
  art.book_id := item->>'bookId';
  art.page := (item->>'page')::integer;
  art.art := item->>'art';
  art.thumbnail := item->>'thumbnail';
  art.drawing := nullif(item->'drawing', 'null'::jsonb);
  if item ? 'title' and jsonb_typeof(item->'title') not in ('string','null') then
    raise exception 'The artwork title must be text.' using errcode = '22023';
  end if;
  art.title := btrim(coalesce(item->>'title',''));
  art.tags := '{}';
  if item ? 'tags' and jsonb_typeof(item->'tags') <> 'null' then
    if jsonb_typeof(item->'tags') is distinct from 'array' then
      raise exception 'Artwork tags must be a list.' using errcode = '22023';
    end if;
    if jsonb_array_length(item->'tags') > 8 or exists (
      select from jsonb_array_elements(item->'tags') as tag(value)
      where jsonb_typeof(value) <> 'string'
    ) then
      raise exception 'Choose up to eight text tags.' using errcode = '22023';
    end if;
    art.tags := array(select btrim(value) from jsonb_array_elements_text(item->'tags') with ordinality as tag(value,ord) order by ord);
  end if;
  art.revision := 1;
  art.updated := case when importing then (item->>'updated')::bigint
                      else floor(extract(epoch from clock_timestamp()) * 1000)::bigint end;
  art.favorite := importing and coalesce((item->>'favorite')::boolean, false);
  if importing then art.finished_at := (item->>'finishedAt')::bigint; end if;
  return art;
end;
$$;

create or replace function safari_private.check_uploaded_artwork() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.book_id like 'uploaded-%' then
    perform 1 from public.safari_uploaded_pages where owner_id=new.owner_id and 'uploaded-' || id::text = new.book_id for key share;
    if not found then raise exception 'This private uploaded page is unavailable.' using errcode='42501'; end if;
  end if;
  return new;
end;
$$;

create or replace function safari_private.record_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'safari_collection_follows' then
    insert into safari_private.artist_milestones values (new.owner_id,'follow',new.collection_id)
      on conflict do nothing;
  else
    insert into safari_private.artist_milestones
      select new.owner_id, a.activity, new.book_id || ':' || new.page
      from (values ('started',true),('post',new.kind = 'post' and new.post_removed_at is null),
        ('complete',new.coverage = 100),('finished',new.finished_at is not null)) as a(activity,earned)
      where a.earned on conflict do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.safari_manage_post(p_owner uuid, p_id uuid, p_revision integer, p_patch jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_revision integer;
  new_tags text[];
begin
  perform safari_private.check_owner(p_owner);
  select revision into current_revision from public.safari_artworks
    where owner_id = p_owner and id = p_id and kind = 'post' and post_removed_at is null
    for update;
  if not found then raise exception 'Post unavailable.' using errcode = 'P0002'; end if;
  if current_revision is distinct from p_revision then
    raise exception 'This post changed. Refresh and try again.' using errcode = '40001';
  end if;

  if jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'Choose one post action.' using errcode = '22023';
  end if;
  if p_patch = '{"remove":true}'::jsonb then
    update public.safari_artworks set post_removed_at = statement_timestamp(),
        post_caption = null, post_tags = null, revision = revision + 1
      where owner_id = p_owner and id = p_id;
    delete from safari_private.reactions where author_id = p_owner and post_id = p_id;
  elsif jsonb_typeof(p_patch->'caption') = 'string' and p_patch - 'caption' = '{}'::jsonb then
    if char_length(p_patch->>'caption') > 280 then
      raise exception 'Captions can have up to 280 characters.' using errcode = '22023';
    end if;
    update public.safari_artworks set post_caption = btrim(p_patch->>'caption'), revision = revision + 1
      where owner_id = p_owner and id = p_id;
  elsif jsonb_typeof(p_patch->'tags') = 'array' and p_patch - 'tags' = '{}'::jsonb then
    if jsonb_array_length(p_patch->'tags') > 8 or exists (
      select from jsonb_array_elements(p_patch->'tags') as tag(value) where jsonb_typeof(value) <> 'string'
    ) then raise exception 'Choose up to eight text tags.' using errcode = '22023'; end if;
    new_tags := array(select btrim(value) from jsonb_array_elements_text(p_patch->'tags')
      with ordinality as tag(value,ord) order by ord);
    if not safari_private.valid_artwork_tags(new_tags) or
        cardinality(new_tags) <> (select count(distinct lower(tag)) from unnest(new_tags) tag) then
      raise exception 'Use distinct tags of 1 to 30 characters.' using errcode = '22023';
    end if;
    update public.safari_artworks set post_tags = new_tags, revision = revision + 1
      where owner_id = p_owner and id = p_id;
  else
    raise exception 'Choose one post action.' using errcode = '22023';
  end if;
end;
$$;

-- Only deliberate post rows and public bylines. Full-size output is fetched
-- one post at a time. Raw artwork and uploaded source tables remain owner-only.
create view safari_private.home_posts as
select a.owner_id,a.id,a.updated,a.revision,a.coverage,a.page,
  case when a.book_id like 'uploaded-%' then 'uploaded-page' else a.book_id end as book_id,
  coalesce(a.post_caption,a.title,'') as caption, coalesce(a.post_tags,a.tags,'{}') as tags,
  coalesce(nullif(btrim(p.display_name),''),nullif(left(btrim(u.raw_user_meta_data->>'username'),40),''),'Safari artist') as author_name,
  case when u.raw_user_meta_data->>'username_color' ~ '^#[0-9a-fA-F]{6}$'
    then u.raw_user_meta_data->>'username_color' end as author_color,
  coalesce(e.plan='cs-plus' and e.paid_until > statement_timestamp(),false) as author_plus,
  a.thumbnail,a.art
from public.safari_artworks a join auth.users u on u.id=a.owner_id
left join public.safari_artists p on p.owner_id=a.owner_id
left join safari_private.exchange_accounts e on e.owner_id=a.owner_id
where a.kind='post' and a.post_removed_at is null and u.is_anonymous is not true;
revoke all on safari_private.home_posts from public,anon,authenticated,service_role;

create function public.safari_home_feed(p_author uuid default null, p_before_updated bigint default null,
  p_before_owner uuid default null, p_before_id uuid default null, p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text)
language sql stable security definer set search_path = '' as $$
  select p.owner_id,p.id,p.updated,p.revision,p.coverage,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion
  from safari_private.home_posts p
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

create function public.safari_home_post(p_author uuid,p_post uuid)
returns table(art text,caption text,tags text[]) language sql stable security definer set search_path = '' as $$
  select p.art,p.caption,p.tags from safari_private.home_posts p where p.owner_id=p_author and p.id=p_post
    and exists (select from auth.users where id=auth.uid() and is_anonymous is not true);
$$;

create function public.safari_react_to_post(p_author uuid,p_post uuid,p_reaction text)
returns void language plpgsql security definer set search_path = '' as $$
declare viewer uuid := auth.uid();
begin
  if not exists (select from auth.users where id=viewer and is_anonymous is not true)
    then raise exception 'Sign in to react.' using errcode='42501'; end if;
  -- Lock the post until the reaction commits, in the same order as remove.
  perform 1 from public.safari_artworks a
  join auth.users u on u.id = a.owner_id and u.is_anonymous is not true
  where a.owner_id = p_author and a.id = p_post
    and a.kind = 'post' and a.post_removed_at is null for update of a;
  if not found then raise exception 'Post unavailable.'; end if;
  if p_reaction is null then
    delete from safari_private.reactions where owner_id=viewer and author_id=p_author and post_id=p_post;
  else
    insert into safari_private.reactions(owner_id,author_id,post_id,emotion) values(viewer,p_author,p_post,p_reaction)
      on conflict(owner_id,author_id,post_id) do update set emotion=excluded.emotion;
    insert into safari_private.artist_milestones values(viewer,'reaction',
      case when viewer=p_author then p_post::text else p_author::text || ':' || p_post::text end) on conflict do nothing;
  end if;
end;
$$;
-- Earlier clients key their reaction map by post ID within their own artist feed.
create or replace function public.safari_artist_progress()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'started',count(*) filter (where activity='started'),
    'finished',count(*) filter (where activity='finished'),
    'post',count(*) filter (where activity='post'),
    'complete',count(*) filter (where activity='complete'),
    'follow',count(*) filter (where activity='follow'),
    'reaction',count(*) filter (where activity='reaction'),
    'spent_quarters',coalesce((select -sum(delta_quarters) from safari_private.token_ledger
      where owner_id=auth.uid() and event_key like 'art:%' and delta_quarters < 0),0),
    'reactions',coalesce((select jsonb_object_agg(post_id,emotion) from safari_private.reactions
      where owner_id=auth.uid() and author_id=auth.uid()),'{}'::jsonb)
  ) from safari_private.artist_milestones where owner_id=auth.uid();
$$;

create or replace function public.safari_react(p_post uuid,p_reaction text)
returns void language sql security invoker set search_path = '' as $$
select public.safari_react_to_post(auth.uid(),p_post,p_reaction);
$$;
revoke all on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),
  public.safari_home_post(uuid,uuid),public.safari_react_to_post(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),
  public.safari_home_post(uuid,uuid),public.safari_react_to_post(uuid,uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
