-- Run against a disposable local Supabase database after the Exchange migration.
begin;
select set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
select set_config('test.second_artist', gen_random_uuid()::text, true);
select set_config('test.anonymous_artist', gen_random_uuid()::text, true);

do $$
declare
  artist uuid := auth.uid();
  second_artist uuid := current_setting('test.second_artist')::uuid;
  guest uuid := current_setting('test.anonymous_artist')::uuid;
begin
  -- Accounts present before migration also receive their full welcome credit.
  assert not exists (
    select from auth.users u where u.is_anonymous is not true and not exists (
      select from safari_private.token_ledger l where l.owner_id = u.id
        and l.event_key = 'signup:' || u.id::text and l.delta_quarters = 40
    )
  );
  insert into auth.users (id, is_anonymous)
    values (artist, false), (second_artist, false), (guest, true);
  assert public.safari_exchange_status() @> '{"balance_quarters":40,"plan":"standard"}'::jsonb;
  assert not exists (select from safari_private.token_ledger where owner_id = guest);

  -- Replaying the backfill over newly triggered accounts must be a no-op.
  insert into safari_private.token_ledger (event_key, owner_id, delta_quarters)
    select 'signup:' || id::text, id, 40 from auth.users
    where id in (artist, second_artist, guest) and is_anonymous is not true
    on conflict (event_key) do nothing;
  assert not found;
  assert (public.safari_exchange_status()->>'balance_quarters')::int = 40;
  insert into safari_private.token_ledger (event_key, owner_id, delta_quarters)
    values ('test:' || artist, artist, -3);
  begin
    insert into safari_private.token_ledger (event_key, owner_id, delta_quarters)
      values ('overdraft:' || artist, artist, -38);
    raise exception 'Expected overdraft rejection';
  exception when check_violation then null;
  end;
  assert (select count(*) from safari_private.token_ledger where owner_id = artist) = 2;
  update safari_private.exchange_accounts set plan = 'explorer', paid_until = now() - interval '1 day'
    where owner_id = artist;
  assert public.safari_exchange_status() @> '{"balance_quarters":37,"plan":"standard"}'::jsonb;
  update safari_private.exchange_accounts set plan = 'cs-plus', paid_until = now() + interval '1 day'
    where owner_id = artist;
  assert not has_function_privilege('anon', 'public.safari_exchange_status()', 'execute');
  assert not has_table_privilege('authenticated', 'safari_private.token_ledger', 'select,insert,update,delete');
  assert not has_table_privilege('authenticated', 'safari_private.exchange_accounts', 'select,insert,update,delete');
end;
$$;

set local role authenticated;
do $$
begin
  assert public.safari_exchange_status() @> '{"balance_quarters":37,"plan":"cs-plus"}'::jsonb;
  perform set_config('request.jwt.claim.sub', current_setting('test.second_artist'), true);
  assert public.safari_exchange_status() @> '{"balance_quarters":40,"plan":"standard"}'::jsonb;
end;
$$;
reset role;
delete from auth.users where id = current_setting('test.second_artist')::uuid;
do $$
begin
  assert not exists (select from safari_private.token_ledger where owner_id = current_setting('test.second_artist')::uuid);
  assert not exists (select from safari_private.exchange_accounts where owner_id = current_setting('test.second_artist')::uuid);
end;
$$;
rollback;
