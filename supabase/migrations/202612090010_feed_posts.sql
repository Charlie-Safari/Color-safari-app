begin;

-- The private picture keeps its original title, tags and full-size image.
-- Null overrides use the original metadata. Empty values deliberately clear it.
alter table public.safari_artworks
  add column post_removed_at timestamptz,
  add column post_caption text check (char_length(post_caption) <= 280),
  add column post_tags text[] check (post_tags is null or safari_private.valid_artwork_tags(post_tags));

create or replace function safari_private.make_art(p_owner uuid, item jsonb, importing boolean)
returns public.safari_artworks language plpgsql set search_path = '' as $$
declare art public.safari_artworks;
begin
  art.owner_id := p_owner;
  art.id := (item->>'id')::uuid;
  art.kind := item->>'kind';
  if art.kind = 'post' then
    -- Every save RPC passes through this constructor. A legacy import must
    -- retain its private image even if the old client never measured coverage.
    if jsonb_typeof(item->'coverage') = 'number' and (item->>'coverage') ~ '^(100|[1-9]?[0-9])$' then
      art.coverage := (item->>'coverage')::smallint;
    end if;
    if art.coverage is distinct from 100 then
      if not importing then
        raise exception 'Reach 100%% before posting.' using errcode = '22023';
      end if;
      art.post_removed_at := statement_timestamp();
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

-- A privately imported picture cannot earn the posting milestone.
create or replace function safari_private.record_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'safari_collection_follows' then
    insert into safari_private.artist_milestones values (new.owner_id,'follow',new.collection_id)
      on conflict do nothing;
  else
    insert into safari_private.artist_milestones
      select new.owner_id, a.activity, new.book_id || ':' || new.page
      from (values ('started',true),('post',new.kind = 'post' and new.coverage = 100 and new.post_removed_at is null),
        ('complete',new.coverage = 100),('finished',new.finished_at is not null)) as a(activity,earned)
      where a.earned on conflict do nothing;
  end if;
  return new;
end;
$$;

create function public.safari_manage_post(p_owner uuid, p_id uuid, p_revision integer, p_patch jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_revision integer;
  new_tags text[];
begin
  perform safari_private.check_owner(p_owner);
  select revision into current_revision from public.safari_artworks
    where owner_id = p_owner and id = p_id and kind = 'post' and coverage = 100 and post_removed_at is null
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
    delete from safari_private.reactions where owner_id = p_owner and post_id = p_id;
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

create or replace function public.safari_react(p_post uuid,p_reaction text)
returns void language plpgsql security definer set search_path = '' as $$
declare artist uuid := auth.uid();
begin
  -- Serialize reactions with removals so a late tap cannot restore a reaction.
  perform 1 from public.safari_artworks
    where owner_id = artist and id = p_post and kind = 'post' and coverage = 100 and post_removed_at is null
    for update;
  if not found then raise exception 'Post unavailable.'; end if;
  if p_reaction is null then
    delete from safari_private.reactions where owner_id = artist and post_id = p_post;
  else
    insert into safari_private.reactions values (artist,p_post,p_reaction)
      on conflict (owner_id,post_id) do update set emotion = excluded.emotion;
    insert into safari_private.artist_milestones values (artist,'reaction',p_post::text) on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.safari_manage_post(uuid,uuid,integer,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.safari_manage_post(uuid,uuid,integer,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
