begin;

create table safari_private.royal_wheel_cycles (
  owner_id uuid not null references auth.users(id) on delete cascade,
  cycle_start date not null,
  prizes integer[] not null,
  primary key(owner_id,cycle_start),
  check(cardinality(prizes)=4 and array_position(prizes,null) is null and prizes <@ array[0,1,2,4,5]
    and prizes[1]+prizes[2]+prizes[3]+prizes[4]<=8)
);
create table safari_private.royal_wheel_receipts (
  owner_id uuid not null,
  monday date not null,
  cycle_start date not null,
  royal_coins integer not null check (royal_coins in (0,1,2,4,5)),
  primary key(owner_id,monday),
  foreign key(owner_id,cycle_start) references safari_private.royal_wheel_cycles(owner_id,cycle_start) on delete cascade,
  check(monday-cycle_start in (0,7,14,21))
);
alter table safari_private.royal_wheel_cycles enable row level security;
alter table safari_private.royal_wheel_receipts enable row level security;
revoke all on safari_private.royal_wheel_cycles,safari_private.royal_wheel_receipts from public,anon,authenticated,service_role;

-- Fixed Monday-to-Monday four-week periods do not depend on calendar months.
create function safari_private.royal_cycle_start(p_monday date) returns date
language sql immutable strict set search_path='' as $$
  select date '2026-12-14' + (floor((p_monday-date '2026-12-14')/28.0)::integer*28);
$$;

-- Initial cycle odds are 10%, 20%, and 70%. The order of its four prizes is shuffled.
create function safari_private.royal_wheel_pattern(p_roll integer) returns integer[]
language sql immutable strict set search_path='' as $$
  select case when p_roll < 10 then array[5,1,1,1]
    when p_roll < 30 then array[4,2,1,1] else array[2,1,1,0] end;
$$;

create function safari_private.award_royal_wheel(p_owner uuid,p_monday date) returns integer
language plpgsql volatile set search_path='' as $$
declare
  start_date date := safari_private.royal_cycle_start(p_monday);
  prizes integer[];
  roll integer;
  prize integer;
begin
  -- The caller holds the same wallet lock used for regular-token spins and purchases.
  select c.prizes into prizes from safari_private.royal_wheel_cycles c
    where c.owner_id=p_owner and c.cycle_start=start_date;
  if not found then
    loop
      roll := get_byte(extensions.gen_random_bytes(1),0);
      exit when roll < 200;
    end loop;
    select array_agg(value order by random()) into prizes
      from unnest(safari_private.royal_wheel_pattern(roll % 100)) as entries(value);
    insert into safari_private.royal_wheel_cycles(owner_id,cycle_start,prizes) values (p_owner,start_date,prizes);
  end if;
  prize := prizes[(p_monday-start_date)/7+1];
  insert into safari_private.royal_wheel_receipts(owner_id,monday,cycle_start,royal_coins)
    values (p_owner,p_monday,start_date,prize) on conflict (owner_id,monday) do nothing;
  if found and prize>0 then
    update safari_private.exchange_accounts set royal_coins=royal_coins+prize where owner_id=p_owner;
  end if;
  return prize;
end;
$$;
revoke all on function safari_private.royal_cycle_start(date),safari_private.royal_wheel_pattern(integer),
  safari_private.award_royal_wheel(uuid,date) from public,anon,authenticated,service_role;

create or replace function safari_private.exchange_snapshot(spin boolean)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  artist uuid := auth.uid();
  spin_monday date := date_trunc('week',statement_timestamp())::date;
  wallet jsonb := safari_private.wheel_status(false);
  royal_prize integer;
begin
  if spin and wallet->>'spin_reward' is null then
    wallet := safari_private.wheel_status(true);
    royal_prize := safari_private.award_royal_wheel(artist,spin_monday);
  else
    select royal_coins into royal_prize from safari_private.royal_wheel_receipts
      where owner_id=artist and royal_wheel_receipts.monday=spin_monday;
  end if;

  return wallet || jsonb_build_object(
    'royal_coins', (select e.royal_coins from safari_private.exchange_accounts e where e.owner_id=artist),
    'royal_spin_reward',royal_prize,
    'royal_cycle_end',(safari_private.royal_cycle_start(spin_monday)+28)::timestamptz,
    'neon_owned',exists(select from safari_private.neon_purchases where owner_id=artist),
    'paid_until',(select paid_until from safari_private.exchange_accounts where owner_id=artist and paid_until>statement_timestamp())
  );
end;
$$;
notify pgrst,'reload schema';
commit;
