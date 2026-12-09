begin;

-- Keep a small private marker so an autosave from another device cannot
-- accidentally recreate an intentionally deleted project.
create table safari_private.deleted_projects (
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null,
  primary key(owner_id,project_id)
);
alter table safari_private.deleted_projects enable row level security;
revoke all on safari_private.deleted_projects from public, anon, authenticated, service_role;

create function safari_private.prevent_deleted_project_save()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text || ':' || new.id::text, 0));
  if exists (select from safari_private.deleted_projects where owner_id=new.owner_id and project_id=new.id) then
    raise exception 'This project was deleted. Start a new drawing to save again.' using errcode='P0002';
  end if;
  return new;
end;
$$;
revoke all on function safari_private.prevent_deleted_project_save() from public, anon, authenticated, service_role;
create trigger prevent_deleted_project_save before insert on public.safari_artworks
  for each row execute function safari_private.prevent_deleted_project_save();

create function public.safari_delete_project(p_owner uuid,p_id uuid,p_revision integer)
returns void language plpgsql security definer set search_path = '' as $$
declare current_revision integer;
begin
  perform safari_private.check_owner(p_owner);
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || p_id::text, 0));
  select revision into current_revision from public.safari_artworks
    where owner_id=p_owner and id=p_id and kind='draft' and finished_at is null for update;
  if not found then raise exception 'This project is unavailable.' using errcode='P0002'; end if;
  if current_revision is distinct from p_revision then
    raise exception 'This project changed on another device. Reopen Draw and try again.' using errcode='40001';
  end if;
  insert into safari_private.deleted_projects(owner_id,project_id) values(p_owner,p_id) on conflict do nothing;
  delete from public.safari_artworks where owner_id=p_owner and id=p_id and kind='draft' and finished_at is null;
end;
$$;
revoke all on function public.safari_delete_project(uuid,uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.safari_delete_project(uuid,uuid,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
