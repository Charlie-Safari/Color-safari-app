begin;

create function safari_private.valid_artwork_tags(tags text[])
returns boolean language sql immutable set search_path = '' as $$
  select cardinality(tags) <= 8 and not exists (
    select from unnest(tags) as tag where tag is null or char_length(btrim(tag)) not between 1 and 30
  );
$$;
revoke all on function safari_private.valid_artwork_tags(text[]) from public, anon, authenticated;

alter table public.safari_artworks
  add column title text not null default '' check (char_length(title) <= 80),
  add column tags text[] not null default '{}' check (safari_private.valid_artwork_tags(tags));

create or replace function safari_private.make_art(p_owner uuid, item jsonb, importing boolean)
returns public.safari_artworks language plpgsql set search_path = '' as $$
declare art public.safari_artworks;
begin
  art.owner_id := p_owner;
  art.id := (item->>'id')::uuid;
  art.kind := item->>'kind';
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

create or replace function public.safari_save_artworks(p_owner uuid, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  art public.safari_artworks;
  prior public.safari_artworks;
  forked boolean;
  response jsonb := '[]';
begin
  perform safari_private.check_owner(p_owner);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 10 then
    raise exception 'Save between one and ten pictures at once.' using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    forked := false;
    art := safari_private.make_art(p_owner,item,false);
    insert into public.safari_artworks select art.* on conflict (owner_id,id) do nothing;
    if not found then
      select * into strict prior from public.safari_artworks where owner_id = p_owner and id = art.id for update;
      -- A normal canvas save only supplies the image; keep any existing caption.
      if not (item ? 'title') then art.title := prior.title; end if;
      if not (item ? 'tags') then art.tags := prior.tags; end if;
      if (prior.kind,prior.book_id,prior.page) is distinct from (art.kind,art.book_id,art.page) then
        raise exception 'This save belongs to a different page.' using errcode = '22023';
      elsif prior.art = art.art and prior.drawing is not distinct from art.drawing
          and prior.title = art.title and prior.tags = art.tags then
        art := prior; -- A retry after a lost response.
      elsif prior.kind = 'draft' and prior.revision = (item->>'revision')::integer then
        update public.safari_artworks set art = art.art, thumbnail = art.thumbnail, drawing = art.drawing,
            title = art.title, tags = art.tags, updated = art.updated, revision = prior.revision + 1
          where owner_id = p_owner and id = prior.id returning * into art;
      else
        -- Preserve newer edits from another device. A stable ID makes a retry
        -- of the same stale snapshot resolve to its existing private copy.
        art.id := md5(prior.id::text || coalesce(item->>'revision','new') ||
          md5(art.art) || md5(coalesce(art.drawing::text,'')) ||
          case when item ? 'title' or item ? 'tags'
            then jsonb_build_array(item->'title', item->'tags', item ? 'title', item ? 'tags')::text
            else '' end)::uuid;
        insert into public.safari_artworks select art.* on conflict (owner_id,id) do nothing;
        select * into strict art from public.safari_artworks where owner_id = p_owner and id = art.id;
        forked := true;
      end if;
    end if;
    response := response || jsonb_build_array(jsonb_build_object('id',art.id,'page',art.page,'updated',art.updated,
      'revision',art.revision,'forked',forked));
  end loop;
  return response;
end;
$$;

-- The new client requires this endpoint so an older deployment cannot acknowledge
-- an image save while silently dropping its title and tags.
create function public.safari_save_artworks_v2(p_owner uuid, p_items jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select public.safari_save_artworks(p_owner, p_items);
$$;
revoke all on function public.safari_save_artworks_v2(uuid,jsonb) from public, anon;
grant execute on function public.safari_save_artworks_v2(uuid,jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
