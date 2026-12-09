begin;

create extension if not exists pgcrypto with schema extensions;

-- This gate only controls the Personal Creations section on the artist page.
-- Existing, owner-only Draw and Profile access stays unchanged.
-- To pause setup and unlocking without deleting existing codes:
-- update safari_private.creation_settings set enabled = false where singleton;
create table safari_private.creation_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into safari_private.creation_settings (enabled) values (true);

create table safari_private.creation_codes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  failures smallint not null default 0 check (failures between 0 and 4),
  retry_at timestamptz not null default '-infinity'
);
alter table safari_private.creation_settings enable row level security;
alter table safari_private.creation_codes enable row level security;
revoke all on safari_private.creation_settings, safari_private.creation_codes
  from public, anon, authenticated, service_role;

create function public.safari_creations_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select from safari_private.creation_settings where enabled
  );
$$;

-- One code per artist. Repeating setup cannot replace an existing code.
create function public.safari_set_creation_code(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  artist uuid := auth.uid();
begin
  if not public.safari_creations_enabled() or p_code is null or p_code !~ '^[0-9]{6}$' then
    return false;
  end if;
  if exists (select from safari_private.creation_codes where owner_id = artist) then
    return false;
  end if;
  insert into safari_private.creation_codes (owner_id, code_hash)
    values (artist, extensions.crypt(p_code, extensions.gen_salt('bf', 11)))
    on conflict (owner_id) do nothing;
  return found;
end;
$$;

create function public.safari_unlock_creations(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  artist uuid := auth.uid();
  entry safari_private.creation_codes%rowtype;
begin
  if not public.safari_creations_enabled() or p_code is null or p_code !~ '^[0-9]{6}$' then
    return false;
  end if;
  -- Serialize attempts per artist. A false result commits the failed attempt.
  select * into entry from safari_private.creation_codes where owner_id = artist for update;
  if not found or entry.retry_at > clock_timestamp() then return false; end if;
  if extensions.crypt(p_code, entry.code_hash) = entry.code_hash then
    update safari_private.creation_codes set failures = 0, retry_at = default where owner_id = artist;
    return true;
  end if;
  update safari_private.creation_codes
    set failures = (failures + 1) % 5,
        retry_at = case when failures = 4 then clock_timestamp() + interval '15 minutes'
                        else '-infinity'::timestamptz end
    where owner_id = artist;
  return false;
end;
$$;

revoke all on function public.safari_creations_enabled(), public.safari_set_creation_code(text),
  public.safari_unlock_creations(text) from public, anon, authenticated, service_role;
grant execute on function public.safari_creations_enabled(), public.safari_set_creation_code(text),
  public.safari_unlock_creations(text) to authenticated;
notify pgrst, 'reload schema';
commit;
