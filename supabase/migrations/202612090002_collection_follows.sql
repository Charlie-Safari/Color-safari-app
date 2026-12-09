begin;

create table public.safari_collection_follows (
  owner_id uuid not null references auth.users(id) on delete cascade,
  collection_id text not null,
  primary key (owner_id, collection_id)
);
alter table public.safari_collection_follows enable row level security;
revoke all on public.safari_collection_follows from public, anon, authenticated, service_role;
grant select on public.safari_collection_follows to authenticated;
create policy read_own_collection_follows on public.safari_collection_follows
  for select to authenticated using (owner_id = (select auth.uid()));

create function public.safari_follow_collection(p_owner uuid, p_collection_id text, p_follow boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform safari_private.check_owner(p_owner);
  if p_follow is null or p_collection_id is null or p_collection_id not in (
    'stories', 'animals', 'puzzles', 'places', 'holidays', 'spiritual',
    'heritage', 'adventures', 'party', 'greeting-cards'
  ) then
    raise exception 'Invalid collection follow request.' using errcode = '22023';
  end if;
  if p_follow then
    insert into public.safari_collection_follows (owner_id, collection_id)
      values (p_owner, p_collection_id) on conflict do nothing;
  else
    delete from public.safari_collection_follows
      where owner_id = p_owner and collection_id = p_collection_id;
  end if;
end;
$$;
revoke all on function public.safari_follow_collection(uuid, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.safari_follow_collection(uuid, text, boolean) to authenticated;

commit;
