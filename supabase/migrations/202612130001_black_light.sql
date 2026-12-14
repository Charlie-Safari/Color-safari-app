begin;

-- One append-only receipt per prepaid term. Wallet months and rental terms are independent.
create table safari_private.black_light_rentals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  page_id text not null check (page_id in (
    'octopus-reef', 'pearl-sisters', 'earthrise-boogie', 'greetings-from-orbit', 'soho-soundcheck', 'blue-ridge-daydream', 'canopy-duet', 'firefly-lane', 'elves-of-the-skywood', 'prism-overdrive'
  )),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  unique (owner_id, page_id, starts_at)
);
alter table safari_private.black_light_rentals enable row level security;
revoke all on safari_private.black_light_rentals from public, anon, authenticated, service_role;
create trigger keep_black_light_receipt before update or delete on safari_private.black_light_rentals
  for each row execute function safari_private.keep_token_entry();

create function public.safari_black_light_access(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_owner is distinct from auth.uid() or not exists (
    select from auth.users where id = p_owner and is_anonymous is not true
      and raw_app_meta_data->>'signup_age_tier' in ('adventurer','seeker','guide')
  ) then raise exception 'Black Light requires a signed-in artist aged 13 or older.' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(page_id, ends_at) from safari_private.black_light_rentals
    where owner_id = p_owner and starts_at <= statement_timestamp() and ends_at > statement_timestamp()), '{}'::jsonb);
end;
$$;

create function public.safari_unlock_black_light(p_owner uuid, p_page text)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  wallet safari_private.exchange_accounts;
  stamp timestamptz := statement_timestamp();
  receipt safari_private.black_light_rentals;
begin
  perform public.safari_black_light_access(p_owner);
  -- Same wallet lock as Neon. Recheck after acquiring it, including concurrent retries.
  wallet := safari_private.purchase_wallet(p_owner);
  select * into receipt from safari_private.black_light_rentals
    where owner_id = p_owner and page_id = p_page and ends_at > stamp
    order by ends_at desc limit 1;
  if found then return jsonb_build_object('status','active','ends_at',receipt.ends_at); end if;
  if wallet.balance_quarters < 4 then return jsonb_build_object('status','insufficient'); end if;
  -- The page constraint rejects unknown designs before any debit.
  insert into safari_private.black_light_rentals(owner_id, page_id, starts_at, ends_at)
    values(p_owner,p_page,stamp,stamp + interval '1 month') returning * into receipt;
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters,recorded_at)
    values('black-light:' || receipt.id,p_owner,-4,stamp);
  return jsonb_build_object('status','unlocked','ends_at',receipt.ends_at);
end;
$$;

revoke all on function public.safari_black_light_access(uuid), public.safari_unlock_black_light(uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function public.safari_black_light_access(uuid), public.safari_unlock_black_light(uuid,text)
  to authenticated;
notify pgrst, 'reload schema';
commit;
