begin;

create or replace function public.safari_add_uploaded_page(p_owner uuid,p_id uuid,p_image text,p_width integer,p_height integer,p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare source public.safari_uploaded_pages;
begin
  perform safari_private.check_owner(p_owner);
  if p_id is null or jsonb_typeof(p_item) is distinct from 'object' or
     p_item->>'bookId' is distinct from ('uploaded-' || p_id::text) or
     p_item->>'kind' is distinct from 'draft' or p_item->>'page' is distinct from '0' then
    raise exception 'Invalid uploaded draft.' using errcode='22023';
  end if;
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

notify pgrst, 'reload schema';
commit;
