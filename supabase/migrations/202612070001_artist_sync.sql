begin;

create schema if not exists safari_private;
revoke all on schema safari_private from public, anon, authenticated;

-- The studio exports JPEG previews and PNG ink/fill layers. Original drafts can
-- also have a compact array of [region, material] pairs in place of a fill image.
create function safari_private.image_ok(image text, max_bytes integer, png_only boolean default false)
returns boolean language sql immutable set search_path = '' as $$
  select image is not null and octet_length(image) between 35 and max_bytes and
    (starts_with(image, 'data:image/png;base64,iVBORw0KGgo') or
      (not png_only and starts_with(image, 'data:image/jpeg;base64,/9j/')));
$$;

create function safari_private.drawing_ok(drawing jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare fill jsonb;
begin
  if jsonb_typeof(drawing) is distinct from 'object' or
     drawing - 'ink' - 'fills' <> '{}'::jsonb or
     not safari_private.image_ok(drawing->>'ink', 8388608, true) then return false; end if;
  if jsonb_typeof(drawing->'fills') = 'string' then
    return safari_private.image_ok(drawing->>'fills', 8388608, true);
  end if;
  if jsonb_typeof(drawing->'fills') is distinct from 'array' then return false; end if;
  if jsonb_array_length(drawing->'fills') > 8192 or octet_length((drawing->'fills')::text) > 1048576 then return false; end if;
  for fill in select value from jsonb_array_elements(drawing->'fills') loop
    if jsonb_typeof(fill) is distinct from 'array' then return false; end if;
    if jsonb_array_length(fill) <> 2 or jsonb_typeof(fill->1) is distinct from 'object'
      or not coalesce((fill->>0) ~ '^[0-9]{1,7}$' and (fill->1->>'color') ~ '^#[[:xdigit:]]{6}$'
        and (fill->1->>'brush') in ('pen','pencil','paint','crayon','watercolor'),false)
      then return false; end if;
  end loop;
  return true;
end;
$$;

create table public.safari_artworks (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  primary key (owner_id,id),
  kind text not null check (kind in ('draft','post')),
  book_id text not null check (book_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  page integer not null check (page between 0 and 9999),
  thumbnail text not null check (safari_private.image_ok(thumbnail, 524288)),
  art text not null check (safari_private.image_ok(art, 8388608)),
  drawing jsonb,
  check ((kind = 'post' and drawing is null) or (kind = 'draft' and safari_private.drawing_ok(drawing))),
  updated bigint not null check (updated between 0 and 253402300799999),
  revision integer not null default 1 check (revision >= 1),
  favorite boolean not null default false,
  finished_at bigint check (finished_at between 0 and 253402300799999)
);
create table public.safari_artists (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (length(trim(display_name)) between 1 and 40),
  avatar text check (avatar in ('giraffe','lion','elephant','butterfly','frog','turtle'))
);
create table public.safari_book_visits (
  owner_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null check (book_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  primary key(owner_id,book_id)
);
create table public.safari_import_sources (
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null check (length(source_id) between 1 and 160),
  primary key(owner_id,source_id)
);

alter table public.safari_artworks enable row level security;
alter table public.safari_artists enable row level security;
alter table public.safari_book_visits enable row level security;
alter table public.safari_import_sources enable row level security;

create policy read_own_artwork on public.safari_artworks for select to authenticated using (owner_id = (select auth.uid()));
create policy read_own_artist on public.safari_artists for select to authenticated using (owner_id = (select auth.uid()));
create policy read_own_visits on public.safari_book_visits for select to authenticated using (owner_id = (select auth.uid()));
create policy read_own_imports on public.safari_import_sources for select to authenticated using (owner_id = (select auth.uid()));
-- All mutations go through owner-checked, fixed-search-path functions. Direct
-- table writes would bypass the drawing revision and retry rules.
revoke all on public.safari_artworks, public.safari_artists, public.safari_book_visits, public.safari_import_sources from public, anon, authenticated;
grant select on public.safari_artworks, public.safari_artists, public.safari_book_visits, public.safari_import_sources to authenticated;

create function safari_private.check_owner(expected uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if expected is null or expected is distinct from auth.uid() then
    raise exception 'Sign in to this artist account.' using errcode = '42501';
  end if;
end;
$$;

create function safari_private.make_art(p_owner uuid, item jsonb, importing boolean)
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
  art.revision := 1;
  art.updated := case when importing then (item->>'updated')::bigint
                      else floor(extract(epoch from clock_timestamp()) * 1000)::bigint end;
  art.favorite := importing and coalesce((item->>'favorite')::boolean, false);
  if importing then art.finished_at := (item->>'finishedAt')::bigint; end if;
  return art;
end;
$$;

create function public.safari_save_artworks(p_owner uuid, p_items jsonb)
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
      if (prior.kind,prior.book_id,prior.page) is distinct from (art.kind,art.book_id,art.page) then
        raise exception 'This save belongs to a different page.' using errcode = '22023';
      elsif prior.art = art.art and prior.drawing is not distinct from art.drawing then
        art := prior; -- A retry after a lost response.
      elsif prior.kind = 'draft' and prior.revision = (item->>'revision')::integer then
        update public.safari_artworks set art = art.art, thumbnail = art.thumbnail, drawing = art.drawing,
            updated = art.updated, revision = prior.revision + 1
          where owner_id = p_owner and id = prior.id returning * into art;
      else
        -- Preserve newer edits from another device. A stable ID makes a retry
        -- of the same stale snapshot resolve to its existing private copy.
        art.id := md5(prior.id::text || coalesce(item->>'revision','new') ||
          md5(art.art) || md5(coalesce(art.drawing::text,'')))::uuid;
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

create function public.safari_update_artwork(p_owner uuid,p_id uuid,p_patch jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  if jsonb_typeof(p_patch) is distinct from 'object' or p_patch - 'favorite' - 'finishedAt' <> '{}'::jsonb
    or p_patch = '{}'::jsonb or (p_patch ? 'favorite' and jsonb_typeof(p_patch->'favorite') <> 'boolean')
    or (p_patch ? 'finishedAt' and jsonb_typeof(p_patch->'finishedAt') not in ('number','null')) then
    raise exception 'Invalid artwork details.' using errcode = '22023';
  end if;
  update public.safari_artworks set
    favorite = case when p_patch ? 'favorite' then (p_patch->>'favorite')::boolean else favorite end,
    finished_at = case when p_patch ? 'finishedAt' then (p_patch->>'finishedAt')::bigint else finished_at end
    where owner_id = p_owner and id = p_id;
  if not found then raise exception 'This artwork is unavailable.' using errcode = 'P0002'; end if;
end;
$$;

create function public.safari_save_artist(p_owner uuid,p_display_name text,p_avatar text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  if p_display_name is null or p_avatar is null then raise exception 'Artist details are required.' using errcode = '22023'; end if;
  insert into public.safari_artists(owner_id,display_name,avatar) values (p_owner,trim(p_display_name),p_avatar)
    on conflict (owner_id) do update set display_name = excluded.display_name, avatar = excluded.avatar;
end;
$$;

create function public.safari_record_book(p_owner uuid,p_book_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  insert into public.safari_book_visits(owner_id,book_id) values (p_owner,p_book_id) on conflict do nothing;
end;
$$;

create function public.safari_import_legacy(p_owner uuid,p_source text,p_items jsonb,p_profile jsonb,p_finish boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  art public.safari_artworks;
begin
  perform safari_private.check_owner(p_owner);
  if p_source is null or length(p_source) not between 1 and 160 or p_finish is null or
    jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 10 then
    raise exception 'Invalid archive.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || p_source,0));
  if exists(select from public.safari_import_sources where owner_id = p_owner and source_id = p_source) then return; end if;
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    art := safari_private.make_art(p_owner,item,true);
    insert into public.safari_artworks select art.* on conflict (owner_id,id) do nothing;
  end loop;
  if p_finish then
    if p_profile is not null and jsonb_typeof(p_profile) = 'object' then
      insert into public.safari_artists(owner_id,display_name,avatar)
        values(p_owner,nullif(trim(p_profile->>'displayName'),''),p_profile->>'avatar')
        on conflict (owner_id) do nothing;
      insert into public.safari_book_visits(owner_id,book_id)
        select p_owner,value from jsonb_array_elements_text(coalesce(p_profile->'exploredBooks','[]'::jsonb))
        on conflict do nothing;
    end if;
    insert into public.safari_import_sources(owner_id,source_id) values(p_owner,p_source);
  end if;
end;
$$;

revoke all on all functions in schema safari_private from public, anon, authenticated;
revoke all on function public.safari_save_artworks(uuid,jsonb), public.safari_update_artwork(uuid,uuid,jsonb),
  public.safari_save_artist(uuid,text,text), public.safari_record_book(uuid,text),
  public.safari_import_legacy(uuid,text,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.safari_save_artworks(uuid,jsonb), public.safari_update_artwork(uuid,uuid,jsonb),
  public.safari_save_artist(uuid,text,text), public.safari_record_book(uuid,text),
  public.safari_import_legacy(uuid,text,jsonb,jsonb,boolean) to authenticated;

commit;
