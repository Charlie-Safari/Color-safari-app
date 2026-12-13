begin;

-- Bind current verified login identities once. Display names and future registrations
-- cannot grant this role. These privileges apply only to published artwork.
create table safari_private.feed_admins (
  owner_id uuid primary key references auth.users(id) on delete cascade
);
alter table safari_private.feed_admins enable row level security;
revoke all on safari_private.feed_admins from public,anon,authenticated,service_role;
do $$
declare login text; expected_email text;
begin
  foreach login in array array['madeira','the-jellyfish','the-giraffe'] loop
    expected_email := encode(extensions.digest(login,'sha256'),'hex') || '@accounts.colorsafari.invalid';
    insert into safari_private.feed_admins(owner_id)
      select id from auth.users
      where email=expected_email and raw_app_meta_data->>'safari_username_alias'=expected_email
        and is_anonymous is not true;
    if not found then raise notice 'No verified current login for feed admin %',login; end if;
  end loop;
end $$;

create function safari_private.feed_allows(p_author uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from auth.users viewer join auth.users artist on artist.id=p_author
    where viewer.id=auth.uid() and viewer.is_anonymous is not true and artist.is_anonymous is not true
      and (viewer.id=artist.id
        or exists(select from safari_private.feed_admins where owner_id in (viewer.id,artist.id))
        or viewer.raw_app_meta_data->>'signup_age_tier' in ('adventurer','seeker')
        or (viewer.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer')
          and artist.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer')))
  );
$$;

create function safari_private.active_subscriber(p_owner uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from safari_private.exchange_accounts
    where owner_id=p_owner and plan in ('explorer','cs-plus') and paid_until>statement_timestamp());
$$;
revoke all on function safari_private.feed_allows(uuid),safari_private.active_subscriber(uuid)
  from public,anon,authenticated,service_role;

-- Source grants are checked for the published version and the artist who owns
-- the underlying outline. This also covers copies already on the Color This shelf.
create or replace view safari_private.color_this_sources as
select a.owner_id,a.id as post_id,a.allow_template,b.id as source_id,b.image,b.width,b.height,l.original_title as title,
  l.original_owner_id,coalesce(l.grant_post,a.id) as grant_post
from public.safari_artworks a
join safari_private.my_page_lineage l on l.owner_id=a.owner_id and a.book_id='uploaded-' || l.id::text
join public.safari_uploaded_pages b on (b.owner_id,b.id)=(l.original_owner_id,l.original_id)
where a.kind='post' and a.post_removed_at is null and l.template_eligible
  and safari_private.feed_allows(a.owner_id) and safari_private.feed_allows(l.original_owner_id);

-- Both feed views read through the same publication and audience boundary.
create or replace view safari_private.home_posts as
select a.owner_id,a.id,a.updated,a.revision,a.coverage,a.page,
  case when a.book_id like 'uploaded-%' then 'uploaded-page' else a.book_id end as book_id,
  coalesce(a.post_caption,a.title,'') as caption,coalesce(a.post_tags,a.tags,'{}') as tags,
  coalesce(nullif(btrim(p.display_name),''),nullif(left(btrim(u.raw_user_meta_data->>'username'),40),''),'Safari artist') as author_name,
  case when u.raw_user_meta_data->>'username_color' ~ '^#[0-9a-fA-F]{6}$' then u.raw_user_meta_data->>'username_color' end as author_color,
  coalesce(e.plan='cs-plus' and e.paid_until>statement_timestamp(),false) as author_plus,
  a.thumbnail,a.art,coalesce(e.plan in ('explorer','cs-plus') and e.paid_until>statement_timestamp(),false) as author_subscriber
from public.safari_artworks a join auth.users u on u.id=a.owner_id
left join public.safari_artists p on p.owner_id=a.owner_id
left join safari_private.exchange_accounts e on e.owner_id=a.owner_id
where a.kind='post' and a.post_removed_at is null and safari_private.feed_allows(a.owner_id);

-- Suppress a restricted original's identifying credits and reuse link even if
-- the version itself was published by an artist this viewer can see.
create or replace view safari_private.published_page_credits as
select a.owner_id,a.id,coalesce(l.template_eligible and a.allow_template,false) as allow_template,
  coalesce(l.template_eligible,false) as template_eligible,l.original_title,l.original_owner_id,
  l.original_author_name,coalesce(l.is_remix,false) as is_remix,l.original_id,l.original_author_color,
  safari_private.active_subscriber(l.original_owner_id) as original_author_subscriber
from public.safari_artworks a
left join safari_private.my_page_lineage l on l.owner_id=a.owner_id and a.book_id='uploaded-' || l.id::text
  and safari_private.feed_allows(l.original_owner_id)
where a.kind='post' and a.post_removed_at is null;

drop function public.safari_home_post(uuid,uuid);
create function public.safari_home_post(p_author uuid,p_post uuid)
returns table(art text,caption text,tags text[],allow_template boolean,template_eligible boolean,original_title text,
  original_owner_id uuid,original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text,
  original_author_subscriber boolean)
language sql stable security definer set search_path='' as $$
  select p.art,p.caption,p.tags,c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,
    c.original_author_name,c.is_remix,case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color,
    c.original_author_subscriber
  from safari_private.home_posts p join safari_private.published_page_credits c using(owner_id,id)
  where p.owner_id=p_author and p.id=p_post;
$$;
drop function public.safari_home_feed(uuid,bigint,uuid,uuid,integer);
create function public.safari_home_feed(p_author uuid default null,p_before_updated bigint default null,
  p_before_owner uuid default null,p_before_id uuid default null,p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,
  allow_template boolean,template_eligible boolean,original_title text,original_owner_id uuid,
  original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text,
  author_subscriber boolean,original_author_subscriber boolean)
language sql stable security definer set search_path='' as $$
  select p.owner_id,p.id,p.updated,p.revision,null::smallint,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,
    c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,c.original_author_name,c.is_remix,
    case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color,
    p.author_subscriber,c.original_author_subscriber
  from safari_private.home_posts p join safari_private.published_page_credits c using(owner_id,id)
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

drop function public.safari_gallery_page_sources(uuid,uuid[]);
create function public.safari_gallery_page_sources(p_owner uuid,p_ids uuid[])
returns table(id uuid,original_title text,original_owner_id uuid,original_author_name text,is_remix boolean,
  original_author_color text,template_eligible boolean,original_author_subscriber boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  perform safari_private.check_owner(p_owner);
  return query select l.id,l.original_title,l.original_owner_id,l.original_author_name,l.is_remix,l.original_author_color,
    l.template_eligible and safari_private.feed_allows(l.original_owner_id),safari_private.active_subscriber(l.original_owner_id)
    from safari_private.my_page_lineage l where l.owner_id=p_owner and l.id=any(p_ids);
end;
$$;

-- An autosave of a stale draft may fork. An old client trying to edit a post
-- must neither change the published item nor publish the edit as a second post.
alter function safari_private.make_art(uuid,jsonb,boolean) rename to prepare_artwork_source;
create function safari_private.make_art(p_owner uuid,item jsonb,importing boolean)
returns public.safari_artworks language plpgsql set search_path='' as $$
declare art public.safari_artworks; prior public.safari_artworks;
begin
  art:=safari_private.prepare_artwork_source(p_owner,item,importing);
  if art.kind='post' and not importing then
    perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || art.id::text,0));
    select * into prior from public.safari_artworks where owner_id=p_owner and id=art.id and kind='post';
    if found and (prior.art is distinct from art.art or prior.drawing is distinct from art.drawing
        or (item ? 'title' and prior.title is distinct from art.title)
        or (item ? 'tags' and prior.tags is distinct from art.tags)
        or (art.coverage is not null and prior.coverage is distinct from art.coverage)) then
      raise exception 'Published posts cannot be edited.' using errcode='22023';
    end if;
  end if;
  return art;
end;
$$;
revoke all on function safari_private.make_art(uuid,jsonb,boolean),safari_private.prepare_artwork_source(uuid,jsonb,boolean)
  from public,anon,authenticated,service_role;

create or replace function public.safari_manage_post(p_owner uuid,p_id uuid,p_revision integer,p_patch jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare current_revision integer;
begin
  perform safari_private.check_owner(p_owner);
  select revision into current_revision from public.safari_artworks
    where owner_id=p_owner and id=p_id and kind='post' and post_removed_at is null for update;
  if not found then raise exception 'Post unavailable.' using errcode='P0002'; end if;
  if p_revision is distinct from current_revision then
    raise exception 'This post changed. Refresh and try again.' using errcode='40001';
  end if;
  if p_patch is distinct from '{"remove":true}'::jsonb then
    raise exception 'Published posts cannot be edited.' using errcode='22023';
  end if;
  update public.safari_artworks set post_removed_at=statement_timestamp(),revision=revision+1
    where owner_id=p_owner and id=p_id;
  delete from safari_private.reactions where author_id=p_owner and post_id=p_id;
end;
$$;

-- The inbox is a projection of real reactions. Existing reactions retain their
-- count and points, without inventing historical notification dates.
create sequence safari_private.reaction_notice_sequence as bigint;
revoke all on sequence safari_private.reaction_notice_sequence from public,anon,authenticated,service_role;
alter table safari_private.reactions
  drop constraint reactions_emotion_check,
  add column notice_id bigint,
  add column notified_at timestamptz,
  add column read_at timestamptz;
update safari_private.reactions set emotion='rainbow' where emotion='look';
alter table safari_private.reactions add constraint reactions_emotion_check
  check (emotion in ('hundred','heart','check','angel','sparkle','rainbow','down','devil','star'));
create index safari_reaction_notices on safari_private.reactions(author_id,notice_id desc) where notice_id is not null;

create or replace function public.safari_react_to_post(p_author uuid,p_post uuid,p_reaction text)
returns void language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid(); emotion_key text:=case when p_reaction='look' then 'rainbow' else p_reaction end;
begin
  if not safari_private.feed_allows(p_author) then raise exception 'Post unavailable.'; end if;
  perform 1 from public.safari_artworks where owner_id=p_author and id=p_post
    and kind='post' and post_removed_at is null for update;
  if not found then raise exception 'Post unavailable.'; end if;
  -- A legacy release sends null on the second tap. No repeat tap removes or duplicates an award.
  if emotion_key is null then return; end if;
  insert into safari_private.reactions as current(owner_id,author_id,post_id,emotion,notice_id,notified_at)
    values(viewer,p_author,p_post,emotion_key,
      case when viewer<>p_author then nextval('safari_private.reaction_notice_sequence') end,
      case when viewer<>p_author then statement_timestamp() end)
    on conflict(owner_id,author_id,post_id) do update set emotion=excluded.emotion
      where current.emotion<>excluded.emotion;
  insert into safari_private.artist_milestones values(viewer,'reaction',
    case when viewer=p_author then p_post::text else p_author::text||':'||p_post::text end)
    on conflict do nothing;
end;
$$;

create function public.safari_my_posts(p_before_updated bigint default null,p_before_id uuid default null,p_limit int default 24)
returns table(id uuid,updated bigint,revision integer,caption text,tags text[],thumbnail text,like_count bigint,
  allow_template boolean,template_eligible boolean)
language sql stable security definer set search_path='' as $$
  select p.id,p.updated,p.revision,p.caption,p.tags,p.thumbnail,
    (select count(*) from safari_private.reactions r where r.author_id=p.owner_id and r.post_id=p.id
       and r.emotion='heart' and r.owner_id<>p.owner_id),c.allow_template,c.template_eligible
  from safari_private.home_posts p join safari_private.published_page_credits c using(owner_id,id)
  where p.owner_id=auth.uid() and (p_before_updated is null or (p.updated,p.id)<(p_before_updated,p_before_id))
  order by p.updated desc,p.id desc limit least(greatest(coalesce(p_limit,24),1),50);
$$;

create function public.safari_my_notifications(p_before_id bigint default null,p_limit int default 24)
returns table(id bigint,kind text,post_id uuid,post_title text,emotion text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
  select r.notice_id,'reaction'::text,p.id,p.caption,r.emotion,r.notified_at,r.read_at
  from safari_private.reactions r join safari_private.home_posts p on (p.owner_id,p.id)=(r.author_id,r.post_id)
  where r.author_id=auth.uid() and r.notice_id is not null and (p_before_id is null or r.notice_id<p_before_id)
  order by r.notice_id desc limit least(greatest(coalesce(p_limit,24),1),50);
$$;
create function public.safari_read_notifications(p_through_id bigint)
returns void language sql security definer set search_path='' as $$
  update safari_private.reactions set read_at=statement_timestamp()
  where author_id=auth.uid() and notice_id<=p_through_id and read_at is null;
$$;

revoke all on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),public.safari_home_post(uuid,uuid),
  public.safari_gallery_page_sources(uuid,uuid[]),public.safari_my_posts(bigint,uuid,integer),
  public.safari_my_notifications(bigint,integer),public.safari_read_notifications(bigint)
  from public,anon,authenticated,service_role;
grant execute on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),public.safari_home_post(uuid,uuid),
  public.safari_gallery_page_sources(uuid,uuid[]),public.safari_my_posts(bigint,uuid,integer),
  public.safari_my_notifications(bigint,integer),public.safari_read_notifications(bigint) to authenticated;

notify pgrst,'reload schema';
commit;
