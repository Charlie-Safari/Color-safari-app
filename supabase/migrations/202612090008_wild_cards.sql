begin;

-- Campaigns are provisioned privately. No redeemable values belong in Git or the app.
create table safari_private.wild_cards (
  id uuid primary key default gen_random_uuid(),
  code_hash bytea unique not null check (octet_length(code_hash) = 32),
  tokens integer not null check (tokens between 1 and 100000000),
  royal_coins integer not null check (royal_coins between 0 and 100000000),
  max_uses integer check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0 and (max_uses is null or uses <= max_uses)),
  message text check (message in ('share', 'private')),
  enabled boolean not null default true
);

-- Keep a receipt for both currencies. Account deletion does not put a limited
-- redemption back into circulation. Monthly token expiration keeps the receipt.
create table safari_private.wild_card_claims (
  owner_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid not null references safari_private.wild_cards(id),
  tokens integer not null check (tokens > 0),
  royal_coins integer not null check (royal_coins >= 0),
  claimed_at timestamptz not null default statement_timestamp(),
  primary key(owner_id, card_id)
);
create table safari_private.wild_card_attempts (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  failures smallint not null default 0 check (failures between 0 and 10),
  since timestamptz not null default statement_timestamp()
);
alter table safari_private.wild_cards enable row level security;
alter table safari_private.wild_card_claims enable row level security;
alter table safari_private.wild_card_attempts enable row level security;
revoke all on safari_private.wild_cards, safari_private.wild_card_claims,
  safari_private.wild_card_attempts from public, anon, authenticated, service_role;

create function public.safari_redeem_wild_card(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  artist uuid := auth.uid();
  stamp timestamptz := statement_timestamp();
  attempt safari_private.wild_card_attempts;
  card safari_private.wild_cards;
begin
  if not exists (select from auth.users where id = artist and is_anonymous is not true)
    then raise exception 'A registered account is required.'; end if;

  -- Serialize attempts per artist, even when separate devices submit together.
  insert into safari_private.wild_card_attempts(owner_id) values (artist)
    on conflict (owner_id) do nothing;
  select * into strict attempt from safari_private.wild_card_attempts
    where owner_id = artist for update;
  if stamp >= attempt.since + interval '5 minutes' then
    update safari_private.wild_card_attempts set failures = 0, since = stamp where owner_id = artist;
  elsif attempt.failures >= 10 then
    return jsonb_build_object('status','rate_limited');
  end if;

  -- A single locked campaign row decides who receives the last available use.
  if octet_length(p_code) between 1 and 128 then
    select * into card from safari_private.wild_cards
      where enabled and code_hash = sha256(convert_to(lower(btrim(p_code)), 'UTF8'))
      for update;
  end if;
  if card.id is null then
    update safari_private.wild_card_attempts set failures = failures + 1,
      since = case when failures = 0 then stamp else since end where owner_id = artist;
    return jsonb_build_object('status','invalid');
  end if;
  if exists (select from safari_private.wild_card_claims where owner_id = artist and card_id = card.id) then
    return jsonb_build_object('status','already_claimed');
  end if;
  if card.uses >= card.max_uses then
    return jsonb_build_object('status','expired');
  end if;

  insert into safari_private.wild_card_claims(owner_id,card_id,tokens,royal_coins)
    values (artist,card.id,card.tokens,card.royal_coins);
  -- The existing ledger trigger opens the UTC month before crediting tokens.
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
    values ('wild:' || card.id || ':' || artist, artist, card.tokens * 4);
  update safari_private.exchange_accounts set royal_coins = royal_coins + card.royal_coins
    where owner_id = artist;
  update safari_private.wild_cards set uses = uses + 1 where id = card.id returning * into card;
  return jsonb_build_object('status','claimed','tokens',card.tokens,'royal_coins',card.royal_coins,
    'remaining',card.max_uses - card.uses,'message',card.message);
end;
$$;
revoke all on function public.safari_redeem_wild_card(text) from public, anon, authenticated, service_role;
grant execute on function public.safari_redeem_wild_card(text) to authenticated;
notify pgrst, 'reload schema';
commit;
