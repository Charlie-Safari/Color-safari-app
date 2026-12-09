begin;

-- The image is bundled with the app. Only the chosen title is user content.
create table public.safari_diner_pages (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  title text not null check (char_length(title) between 1 and 80 and title ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  primary key (owner_id, id)
);
create index safari_diner_pages_by_artist on public.safari_diner_pages (owner_id, created_at desc);
alter table public.safari_diner_pages enable row level security;
revoke all on public.safari_diner_pages from public, anon, authenticated, service_role;
grant select on public.safari_diner_pages to authenticated;
create policy read_own_diner_pages on public.safari_diner_pages
  for select to authenticated using (owner_id = (select auth.uid()));

create function public.safari_save_diner_page(p_owner uuid, p_id uuid, p_title text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  if exists (
    select from auth.users where id = p_owner and
      coalesce(raw_app_meta_data->>'signup_age_tier', raw_user_meta_data->>'signup_age_tier') in ('kinder','explorer')
  ) then
    raise exception 'This preview is available for this visit only.' using errcode = '42501';
  end if;
  insert into public.safari_diner_pages (owner_id, id, title)
    values (p_owner, p_id, btrim(p_title))
    on conflict (owner_id, id) do nothing;
end;
$$;
revoke all on function public.safari_save_diner_page(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.safari_save_diner_page(uuid,uuid,text) to authenticated;
notify pgrst, 'reload schema';
commit;
