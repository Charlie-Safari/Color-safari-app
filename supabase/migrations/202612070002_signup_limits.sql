begin;

create schema if not exists safari_private;
revoke all on schema safari_private from public, anon, authenticated;

-- A slot is an hourly rotating, server-keyed bucket shared by possible clients.
create table safari_private.signup_limits (
  window_start timestamptz not null,
  bucket integer not null check (bucket between 0 and 1048575),
  attempts smallint not null check (attempts between 1 and 12),
  primary key (window_start, bucket)
);
alter table safari_private.signup_limits enable row level security;
revoke all on safari_private.signup_limits from public, anon, authenticated;

create function public.safari_consume_signup(p_bucket integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_window timestamptz := date_trunc('hour', now(), 'UTC');
begin
  delete from safari_private.signup_limits where window_start < current_window - interval '1 hour';
  insert into safari_private.signup_limits as quota (window_start, bucket, attempts)
  values (current_window, p_bucket, 1)
  on conflict (window_start, bucket) do update set attempts = quota.attempts + 1
    where quota.attempts < 12;
  return found;
end;
$$;

revoke all on function public.safari_consume_signup(integer) from public, anon, authenticated;
grant execute on function public.safari_consume_signup(integer) to service_role;

-- Auth's admin API can insert the user before applying its app_metadata in the
-- same transaction. Check the committed candidate row after both writes.
create function safari_private.require_username_alias_marker()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from auth.users u
    where u.id = new.id and lower(u.email) like '%@accounts.colorsafari.invalid'
      and (u.raw_app_meta_data ->> 'safari_username_alias') is distinct from lower(u.email)
  ) then
    raise exception 'Reserved Color Safari username address' using errcode = '23514';
  end if;
  return null;
end;
$$;
revoke all on function safari_private.require_username_alias_marker() from public, anon, authenticated;

create constraint trigger safari_reserve_username_alias
after insert or update of email, raw_app_meta_data on auth.users
deferrable initially deferred for each row
when (lower(new.email) like '%@accounts.colorsafari.invalid')
execute function safari_private.require_username_alias_marker();

commit;
