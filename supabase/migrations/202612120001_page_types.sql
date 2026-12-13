begin;

alter table public.safari_artworks add column allow_template boolean default false;

-- Harmony 111 authorized sharing the blank sources for existing uploaded-page posts.
update public.safari_artworks a set allow_template = true
where a.owner_id = 'b590b13a-293c-448a-b26a-ea2fe8a9c09e'::uuid
  and a.kind = 'post' and a.post_removed_at is null
  and exists (select from public.safari_uploaded_pages s
    where s.owner_id = a.owner_id and a.book_id = 'uploaded-' || s.id::text);

-- Apply the new posting threshold to future official posts, leaving old posts alone.
create function safari_private.check_official_post_coverage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'post' and new.post_removed_at is null
      and new.book_id <> 'blank-canvas' and new.book_id not like 'uploaded-%'
      and (new.coverage is null or new.coverage < 90) then
    raise exception 'Must complete at least 90%% to post on feed.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger check_official_post_coverage
before insert or update of kind,book_id,coverage,post_removed_at on public.safari_artworks
for each row execute function safari_private.check_official_post_coverage();
revoke all on function safari_private.check_official_post_coverage() from public,anon,authenticated;

-- A permission is recorded atomically with the newly created post.
create function public.safari_publish_artwork(p_owner uuid,p_item jsonb,p_allow_template boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb; post_id uuid; source_book text;
begin
  perform safari_private.check_owner(p_owner);
  if jsonb_typeof(p_item) <> 'object' or p_item->>'kind' <> 'post' or p_allow_template is null then
    raise exception 'Invalid post.' using errcode='22023';
  end if;
  post_id := (p_item->>'id')::uuid;
  source_book := p_item->>'bookId';
  if p_allow_template and source_book not like 'uploaded-%' then
    raise exception 'Only an uploaded coloring page can be shared as a template.' using errcode='22023';
  end if;
  result := public.safari_save_artworks_v3(p_owner,jsonb_build_array(p_item));
  update public.safari_artworks set allow_template = p_allow_template
    where owner_id = p_owner and id = (result->0->>'id')::uuid and kind = 'post' and post_removed_at is null;
  if not found then raise exception 'Post unavailable.'; end if;
  return result;
end;
$$;

-- No original can be accessed through this function without an active sharing post.
create function public.safari_shared_template(p_author uuid,p_post uuid)
returns table(image text,width integer,height integer)
language sql stable security definer set search_path = '' as $$
  select source.image,source.width,source.height
  from public.safari_artworks post
  join public.safari_uploaded_pages source
    on source.owner_id=post.owner_id and post.book_id='uploaded-' || source.id::text
  join auth.users author on author.id=post.owner_id and author.is_anonymous is not true
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and post.owner_id=p_author and post.id=p_post and post.kind='post'
    and post.post_removed_at is null and post.allow_template;
$$;

drop function public.safari_home_feed(uuid,bigint,uuid,uuid,integer);
create function public.safari_home_feed(p_author uuid default null, p_before_updated bigint default null,
  p_before_owner uuid default null, p_before_id uuid default null, p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,allow_template boolean)
language sql stable security definer set search_path = '' as $$
  select p.owner_id,p.id,p.updated,p.revision,p.coverage,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,coalesce(a.allow_template,false)
  from safari_private.home_posts p
  join public.safari_artworks a on (a.owner_id,a.id)=(p.owner_id,p.id)
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where exists (select from auth.users where id=auth.uid() and is_anonymous is not true)
    and (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

create or replace function public.safari_delete_project(p_owner uuid,p_id uuid,p_revision integer)
returns void language plpgsql security definer set search_path = '' as $$
declare current_revision integer; original_book text; locked_book text; source_id uuid;
begin
  perform safari_private.check_owner(p_owner);
  select book_id into original_book from public.safari_artworks
    where owner_id=p_owner and id=p_id and kind='draft' and finished_at is null;
  if not found then raise exception 'This project is unavailable.' using errcode='P0002'; end if;
  if original_book like 'uploaded-%' then
    select id into source_id from public.safari_uploaded_pages
      where owner_id=p_owner and 'uploaded-' || id::text=original_book for update;
    if not found then raise exception 'This project is unavailable.' using errcode='P0002'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || p_id::text, 0));
  select revision,book_id into current_revision,locked_book from public.safari_artworks
    where owner_id=p_owner and id=p_id and kind='draft' and finished_at is null for update;
  if not found or locked_book is distinct from original_book then
    raise exception 'This project is unavailable.' using errcode='P0002';
  end if;
  if current_revision is distinct from p_revision then
    raise exception 'This project changed on another device. Reopen Draw and try again.' using errcode='40001';
  end if;
  insert into safari_private.deleted_projects(owner_id,project_id) values(p_owner,p_id) on conflict do nothing;
  delete from public.safari_artworks where owner_id=p_owner and id=p_id and kind='draft' and finished_at is null;
end;
$$;

revoke all on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),
  public.safari_publish_artwork(uuid,jsonb,boolean),public.safari_shared_template(uuid,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.safari_home_feed(uuid,bigint,uuid,uuid,integer),
  public.safari_publish_artwork(uuid,jsonb,boolean),public.safari_shared_template(uuid,uuid)
  to authenticated;
notify pgrst,'reload schema';
commit;
