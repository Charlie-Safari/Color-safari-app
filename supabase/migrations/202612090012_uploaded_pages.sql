begin;

-- Originals remain private to their owner and survive a CS+ expiry. Only a
-- current CS+ subscriber may add a new source.
create table public.safari_uploaded_pages (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  image text not null check (safari_private.image_ok(image, 8388608, true)),
  width integer not null check (width between 1 and 1400),
  height integer not null check (height between 1 and 1400),
  created_at timestamptz not null default statement_timestamp(),
  primary key(owner_id,id)
);
alter table public.safari_uploaded_pages enable row level security;
create policy read_own_uploaded_pages on public.safari_uploaded_pages for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.safari_uploaded_pages from public, anon, authenticated;
grant select on public.safari_uploaded_pages to authenticated;

-- Save the original and first draft together so a failed save, sign-out or
-- connection loss cannot leave a source with no library entry. Stable IDs make
-- a retry after a lost response safe.
create function public.safari_add_uploaded_page(p_owner uuid,p_id uuid,p_image text,p_width integer,p_height integer,p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare source public.safari_uploaded_pages;
begin
  perform safari_private.check_owner(p_owner);
  if p_id is null or jsonb_typeof(p_item) is distinct from 'object' or
     p_item->>'bookId' is distinct from ('uploaded-' || p_id::text) or
     p_item->>'kind' is distinct from 'draft' or p_item->>'page' is distinct from '0' then
    raise exception 'Invalid uploaded draft.' using errcode='22023';
  end if;
  perform 1 from public.safari_uploaded_pages where owner_id=p_owner and id=p_id for key share;
  if not found and not exists (
    select from safari_private.exchange_accounts where owner_id=p_owner and plan='cs-plus' and paid_until > statement_timestamp()
  ) then raise exception 'An active CS+ membership is required.' using errcode='42501'; end if;
  insert into public.safari_uploaded_pages(owner_id,id,image,width,height) values(p_owner,p_id,p_image,p_width,p_height)
    on conflict(owner_id,id) do nothing;
  select * into strict source from public.safari_uploaded_pages where owner_id=p_owner and id=p_id for key share;
  if (source.image,source.width,source.height) is distinct from (p_image,p_width,p_height) then
    raise exception 'The uploaded page does not match.' using errcode='22023';
  end if;
  return public.safari_save_artworks_v3(p_owner,jsonb_build_array(p_item));
end;
$$;
revoke all on function public.safari_add_uploaded_page(uuid,uuid,text,integer,integer,jsonb) from public, anon, authenticated;
grant execute on function public.safari_add_uploaded_page(uuid,uuid,text,integer,integer,jsonb) to authenticated;

-- Client-side hidden controls are not a privacy boundary. Uploaded originals
-- and their colored drafts cannot be inserted as public feed posts by any client.
create function safari_private.check_uploaded_artwork() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.book_id like 'uploaded-%' then
    if new.kind <> 'draft' then raise exception 'This private uploaded page is unavailable.' using errcode='42501'; end if;
    perform 1 from public.safari_uploaded_pages where owner_id=new.owner_id and 'uploaded-' || id::text = new.book_id for key share;
    if not found then raise exception 'This private uploaded page is unavailable.' using errcode='42501'; end if;
  end if;
  return new;
end;
$$;
create trigger check_uploaded_artwork before insert or update of owner_id,book_id,kind on public.safari_artworks
for each row execute function safari_private.check_uploaded_artwork();
revoke all on function safari_private.check_uploaded_artwork() from public, anon, authenticated;
-- Lock the source before the project (the same order as insertion). A
-- concurrent new draft must finish first or observe a removed source.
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
  if source_id is not null then
    delete from public.safari_uploaded_pages where owner_id=p_owner and id=source_id
      and not exists (select from public.safari_artworks where owner_id=p_owner and book_id=original_book);
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
