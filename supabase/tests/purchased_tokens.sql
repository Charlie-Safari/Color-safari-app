begin;
do $$
declare
  artist uuid := gen_random_uuid();
  wallet safari_private.exchange_accounts;
begin
  insert into auth.users(id,is_anonymous) values (artist,false);
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
    values ('purchase:' || artist,artist,60) on conflict do nothing;
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
    values ('purchase:' || artist,artist,60) on conflict do nothing;
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
    values ('test:spend:' || artist,artist,-20);
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist;
  assert wallet.balance_quarters = 80 and wallet.purchased_quarters = 60;
  update safari_private.exchange_accounts set token_month = token_month - interval '1 month' where owner_id = artist;
  perform safari_private.open_token_month(artist);
  perform safari_private.open_token_month(artist);
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist;
  assert wallet.balance_quarters = 60 and wallet.purchased_quarters = 60;
  insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
    values ('test:spend-paid:' || artist,artist,-5);
  select * into strict wallet from safari_private.exchange_accounts where owner_id = artist;
  assert wallet.balance_quarters = 55 and wallet.purchased_quarters = 55;
end;
$$;
rollback;
