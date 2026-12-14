begin;

-- Keep existing monthly receipts intact. A Royal purchase has no end date.
alter table safari_private.black_light_rentals
  add column royal_coins smallint not null default 0,
  add constraint black_light_currency_term check (
    (royal_coins = 0 and isfinite(ends_at)) or
    (royal_coins = 1 and ends_at = 'infinity'::timestamptz)
  );
create unique index black_light_lifetime_once
  on safari_private.black_light_rentals(owner_id, page_id) where royal_coins = 1;

create or replace function public.safari_black_light_access(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_owner is distinct from auth.uid() or not exists (
    select from auth.users where id = p_owner and is_anonymous is not true
      and raw_app_meta_data->>'signup_age_tier' in ('adventurer','seeker','guide')
  ) then raise exception 'Black Light requires a signed-in artist aged 13 or older.' using errcode = '42501'; end if;
  -- A permanent purchase takes precedence over a rental of the same design.
  return coalesce((select jsonb_object_agg(page_id, expiry) from (
    select page_id, max(ends_at) as expiry from safari_private.black_light_rentals
    where owner_id = p_owner and (royal_coins = 1 or
      (starts_at <= statement_timestamp() and ends_at > statement_timestamp()))
    group by page_id
  ) as rights), '{}'::jsonb);
end;
$$;

create function public.safari_buy_black_light(p_owner uuid, p_page text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  wallet safari_private.exchange_accounts;
begin
  perform public.safari_black_light_access(p_owner);
  -- Serialize purchases with rentals and other wallet operations, then recheck.
  wallet := safari_private.purchase_wallet(p_owner);
  if exists(select from safari_private.black_light_rentals
    where owner_id = p_owner and page_id = p_page and royal_coins = 1)
  then return jsonb_build_object('status','owned','ends_at','infinity'); end if;
  if wallet.royal_coins < 1 then return jsonb_build_object('status','insufficient'); end if;
  -- The existing page constraint rejects unknown designs before the debit.
  insert into safari_private.black_light_rentals(owner_id, page_id, starts_at, ends_at, royal_coins)
    values(p_owner, p_page, clock_timestamp(), 'infinity', 1);
  update safari_private.exchange_accounts set royal_coins = royal_coins - 1 where owner_id = p_owner;
  return jsonb_build_object('status','purchased','ends_at','infinity');
end;
$$;

revoke all on function public.safari_buy_black_light(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.safari_buy_black_light(uuid,text) to authenticated;
notify pgrst, 'reload schema';
commit;
