begin;

-- Private uploads and Blank Canvas are the two personal source namespaces.
create function safari_private.is_personal_page(book text)
returns boolean language sql immutable strict set search_path = '' as $$
  select book = 'blank-canvas' or book like 'uploaded-%';
$$;
revoke all on function safari_private.is_personal_page(text) from public, anon, authenticated, service_role;

create or replace function safari_private.parse_artwork(p_owner uuid, item jsonb, importing boolean)
returns public.safari_artworks language plpgsql set search_path = '' as $$
declare art public.safari_artworks;
begin
  art.owner_id := p_owner;
  art.id := (item->>'id')::uuid;
  art.kind := item->>'kind';
  art.book_id := item->>'bookId';
  if art.kind = 'post' and not safari_private.is_personal_page(art.book_id) then
    if jsonb_typeof(item->'coverage') = 'number' and (item->>'coverage') ~ '^(100|[1-9]?[0-9])$' then
      art.coverage := (item->>'coverage')::smallint;
    end if;
    if not importing and art.coverage is null then
      raise exception 'Official page coverage required.' using errcode = '22023';
    end if;
  end if;
  if art.kind = 'post' and importing then
    art.post_removed_at := statement_timestamp();
  end if;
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

create or replace function public.safari_save_artworks_v3(p_owner uuid,p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved jsonb;
  item jsonb;
  pos integer := 0;
  pct smallint;
begin
  perform safari_private.check_owner(p_owner);
  saved := public.safari_save_artworks(p_owner,p_items);
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    pos := pos + 1;
    if safari_private.is_personal_page(item->>'bookId') then continue; end if;
    if jsonb_typeof(item->'coverage') is distinct from 'number'
      or (item->>'coverage') !~ '^(100|[1-9]?[0-9])$' then raise exception 'Invalid coverage.'; end if;
    pct := (item->>'coverage')::smallint;
    update public.safari_artworks set coverage = pct
      where owner_id = p_owner and id = (saved->(pos-1)->>'id')::uuid and coverage is distinct from pct;
  end loop;
  return saved;
end;
$$;

create or replace function safari_private.check_official_post_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if safari_private.is_personal_page(new.book_id) then
    new.coverage := null;
  elsif new.kind = 'post' and new.post_removed_at is null and (new.coverage is null or new.coverage < 90) then
    raise exception 'Must complete at least 90%% of the drawing to post.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Older clients can keep reading the existing feed response shape. No public percentage is returned.
create or replace function public.safari_home_feed(p_author uuid default null,p_before_updated bigint default null,
  p_before_owner uuid default null,p_before_id uuid default null,p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,
  allow_template boolean,template_eligible boolean)
language sql stable security definer set search_path = '' as $$
  select p.owner_id,p.id,p.updated,p.revision,null::smallint,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,coalesce(s.allow_template,false),s.post_id is not null
  from safari_private.home_posts p
  left join safari_private.color_this_sources s on s.owner_id=p.owner_id and s.post_id=p.id
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

-- Clearing an obsolete measurement is not new activity. This DDL holds the artwork
-- table lock until commit, so regular writes cannot miss their milestone trigger.
alter table public.safari_artworks disable trigger artist_page_activity;
update public.safari_artworks set coverage = null
  where safari_private.is_personal_page(book_id) and coverage is not null;
alter table public.safari_artworks enable trigger artist_page_activity;

notify pgrst, 'reload schema';
commit;
