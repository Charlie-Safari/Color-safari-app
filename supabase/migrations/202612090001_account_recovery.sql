begin;

-- The server generates a random code and sends only its SHA-256 digest here.
create table safari_private.recovery_codes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  digest text not null check (digest ~ '^[0-9a-f]{64}$'),
  leased_until timestamptz not null default '-infinity'
);
alter table safari_private.recovery_codes enable row level security;
revoke all on safari_private.recovery_codes from public, anon, authenticated, service_role;

create function public.safari_set_recovery(p_owner uuid, p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into safari_private.recovery_codes as codes (owner_id, digest)
  select u.id, lower(p_digest)
  from auth.users u
  where u.id = p_owner
    and lower(u.email) ~ '^[0-9a-f]{64}@accounts[.]colorsafari[.]invalid$'
    and u.raw_app_meta_data ->> 'safari_username_alias' = lower(u.email)
    and lower(p_digest) ~ '^[0-9a-f]{64}$'
  on conflict (owner_id) do update set digest = excluded.digest, leased_until = default
    where codes.leased_until <= now();
  return found;
end;
$$;

-- A single conditional update reserves the code while the server calls Auth.
-- A failed Auth request leaves the original code usable after the lease.
create function public.safari_claim_recovery(p_alias text, p_digest text)
returns uuid language sql security definer set search_path = '' as $$
  update safari_private.recovery_codes as codes
  set leased_until = now() + interval '2 minutes'
  from auth.users u
  where codes.owner_id = u.id
    and lower(u.email) = lower(p_alias)
    and lower(u.email) ~ '^[0-9a-f]{64}@accounts[.]colorsafari[.]invalid$'
    and u.raw_app_meta_data ->> 'safari_username_alias' = lower(u.email)
    and codes.digest = lower(p_digest)
    and codes.leased_until <= now()
  returning codes.owner_id;
$$;

revoke all on function public.safari_set_recovery(uuid, text),
  public.safari_claim_recovery(text, text) from public, anon, authenticated;
grant execute on function public.safari_set_recovery(uuid, text),
  public.safari_claim_recovery(text, text) to service_role;

-- Invalidate in the password transaction, including changes made outside recovery.
create function safari_private.clear_recovery_code()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from safari_private.recovery_codes where owner_id = new.id;
  return null;
end;
$$;
revoke all on function safari_private.clear_recovery_code() from public, anon, authenticated, service_role;
create trigger clear_safari_recovery_code after update of encrypted_password on auth.users
  for each row when (old.encrypted_password is distinct from new.encrypted_password)
  execute function safari_private.clear_recovery_code();

commit;
