begin;

-- Absence means off. An account is never enrolled by this migration.
create table safari_private.exit_codes (
  owner_id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
  code_hash text not null,
  signup_ticket uuid,
  failures smallint not null default 0 check (failures between 0 and 4),
  retry_at timestamptz not null default '-infinity'
);
create table safari_private.exit_code_setups (
  ticket uuid primary key default gen_random_uuid(),
  alias text not null,
  code_hash text not null,
  expires_at timestamptz not null default (clock_timestamp() + interval '10 minutes'),
  signup_tx xid8
);
create index exit_code_setups_alias on safari_private.exit_code_setups(alias);
create index exit_code_setups_expiration on safari_private.exit_code_setups(expires_at);
alter table safari_private.exit_codes enable row level security;
alter table safari_private.exit_code_setups enable row level security;
revoke all on safari_private.exit_codes, safari_private.exit_code_setups from public,anon,authenticated,service_role;

-- Auth receives an opaque ticket. Only the private tables ever hold a salted hash.
create function public.safari_prepare_exit_code(p_alias text, p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare ticket_id uuid := gen_random_uuid();
begin
  if p_alias is null or p_alias !~ '^[0-9a-f]{64}@accounts[.]colorsafari[.]invalid$'
      or p_code is null or p_code !~ '^[0-9]{3}$' then
    raise exception 'Invalid exit code setup.' using errcode='22023';
  end if;
  delete from safari_private.exit_code_setups where expires_at <= clock_timestamp();
  -- Existing usernames follow the usual Auth duplicate-account response.
  if not exists(select from auth.users where lower(email)=p_alias) then
    insert into safari_private.exit_code_setups(ticket,alias,code_hash)
      values(ticket_id,p_alias,extensions.crypt(p_code,extensions.gen_salt('bf',10)));
  end if;
  return ticket_id;
end;
$$;

create function safari_private.apply_signup_exit_code()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  ticket_id uuid;
  prepared_hash text;
begin
  -- GoTrue may add admin metadata in a second write before its transaction commits.
  if tg_op='INSERT' then
    update safari_private.exit_code_setups set signup_tx=pg_current_xact_id()
      where alias=lower(new.email) and expires_at > clock_timestamp();
  end if;
  if not coalesce(new.raw_app_meta_data ? 'safari_exit_setup',false) then return new; end if;
  ticket_id := (new.raw_app_meta_data->>'safari_exit_setup')::uuid;
  new.raw_app_meta_data := new.raw_app_meta_data - 'safari_exit_setup';
  if new.is_anonymous is true or (new.raw_app_meta_data->>'safari_username_alias') is distinct from lower(new.email)
      or coalesce(new.raw_app_meta_data->>'signup_age_tier','') not in ('kinder','explorer') then
    raise exception 'Invalid exit code setup.' using errcode='22023';
  end if;
  if exists (select from safari_private.exit_codes where owner_id=new.id and signup_ticket=ticket_id) then
    return new;
  end if;
  delete from safari_private.exit_code_setups where ticket=ticket_id and alias=lower(new.email)
      and signup_tx=pg_current_xact_id() and expires_at>clock_timestamp()
    returning code_hash into prepared_hash;
  if not found then raise exception 'Exit code setup expired. Please try again.' using errcode='22023'; end if;
  insert into safari_private.exit_codes(owner_id,code_hash,signup_ticket) values(new.id,prepared_hash,ticket_id);
  return new;
end;
$$;
create trigger safari_enroll_exit_code before insert or update of raw_app_meta_data on auth.users
  for each row execute function safari_private.apply_signup_exit_code();

create function public.safari_exit_code(p_owner uuid,p_action text,p_code text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  entry safari_private.exit_codes;
  eligible boolean;
begin
  perform safari_private.check_owner(p_owner);
  select coalesce(u.raw_app_meta_data->>'signup_age_tier',u.raw_user_meta_data->>'signup_age_tier','')
    in ('kinder','explorer') into eligible
    from auth.users u where u.id=p_owner and u.is_anonymous is not true;
  if not found then raise exception 'Sign in to this artist account.' using errcode='42501'; end if;
  if p_action is null or p_action not in ('status','enable','verify','disable') then
    raise exception 'Invalid exit code action.' using errcode='22023';
  end if;
  if p_action='status' then
    if exists(select from safari_private.exit_codes where owner_id=p_owner) then return 'on'; end if;
    return case when eligible then 'off' else 'ineligible' end;
  end if;
  if p_code is null or p_code !~ '^[0-9]{3}$' then
    raise exception 'Enter exactly three digits.' using errcode='22023';
  end if;
  if p_action='enable' then
    if not eligible then return 'ineligible'; end if;
    insert into safari_private.exit_codes(owner_id,code_hash)
      values(p_owner,extensions.crypt(p_code,extensions.gen_salt('bf',10)))
      on conflict(owner_id) do nothing;
    return case when found then 'on' else 'already_on' end;
  end if;
  -- Both operations share a serialized attempt counter. Returning commits a failed attempt.
  select * into entry from safari_private.exit_codes where owner_id=p_owner for update;
  if not found then return case when eligible then 'off' else 'ineligible' end; end if;
  if entry.retry_at>clock_timestamp() then return 'locked'; end if;
  if extensions.crypt(p_code,entry.code_hash) <> entry.code_hash then
    update safari_private.exit_codes set failures=(failures+1)%5,
      retry_at=case when failures=4 then clock_timestamp()+interval '15 minutes' else '-infinity'::timestamptz end
      where owner_id=p_owner;
    return case when entry.failures=4 then 'locked' else 'wrong' end;
  end if;
  if p_action='disable' then
    delete from safari_private.exit_codes where owner_id=p_owner;
    return 'off';
  end if;
  update safari_private.exit_codes set failures=0,retry_at=default where owner_id=p_owner;
  return 'ok';
end;
$$;

revoke all on function public.safari_prepare_exit_code(text,text),safari_private.apply_signup_exit_code(),
  public.safari_exit_code(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.safari_prepare_exit_code(text,text) to service_role;
grant execute on function public.safari_exit_code(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
