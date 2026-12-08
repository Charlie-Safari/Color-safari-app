begin;
create table public.safari_trading_cards (
  owner_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  earned_at timestamptz not null default now(),
  primary key (owner_id, card_id)
);
alter table public.safari_trading_cards enable row level security;
revoke all on public.safari_trading_cards from public, anon, authenticated;
grant select on public.safari_trading_cards to authenticated;
create policy read_own_trading_cards on public.safari_trading_cards
  for select to authenticated using (owner_id = (select auth.uid()));

create function safari_private.award_first_drawing_card()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.safari_trading_cards (owner_id, card_id)
    values (new.owner_id, 'disco-giraffe-0001') on conflict do nothing;
  return new;
end;
$$;
revoke all on function safari_private.award_first_drawing_card() from public, anon, authenticated;
create trigger award_first_drawing_card after insert or update of finished_at on public.safari_artworks
  for each row when (new.finished_at is not null)
  execute function safari_private.award_first_drawing_card();

insert into public.safari_trading_cards (owner_id, card_id)
  select distinct owner_id, 'disco-giraffe-0001' from public.safari_artworks
  where finished_at is not null on conflict do nothing;
commit;
