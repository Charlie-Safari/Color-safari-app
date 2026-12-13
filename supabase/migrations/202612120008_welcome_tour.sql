begin;

-- Enroll accounts at creation from this release onward. Existing artists have no row.
create table safari_private.welcome_tours (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  step smallint not null default 0 check (step between 0 and 11)
);
alter table safari_private.welcome_tours enable row level security;
revoke all on safari_private.welcome_tours from public, anon, authenticated, service_role;
create function safari_private.enroll_welcome_tour() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into safari_private.welcome_tours(owner_id) values (new.id);
  return new;
end;
$$;
revoke all on function safari_private.enroll_welcome_tour() from public, anon, authenticated, service_role;
create trigger safari_enroll_welcome_tour after insert on auth.users
  for each row execute function safari_private.enroll_welcome_tour();

-- Step 11 means finished or dismissed. Delayed tabs can never rewind a tutorial.
create function public.safari_welcome_tour(p_owner uuid, p_step integer default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare current_step integer;
begin
  if p_owner is distinct from auth.uid() or not exists (
    select from auth.users where id = p_owner and is_anonymous is not true
  ) then raise exception 'A registered account is required.'; end if;
  if p_step is null then
    select step into current_step from safari_private.welcome_tours where owner_id = p_owner;
  else
    if p_step not between 0 and 11 then raise exception 'Invalid tour step.'; end if;
    update safari_private.welcome_tours set step = greatest(step, p_step)
    where owner_id = p_owner returning step into current_step;
  end if;
  return current_step;
end;
$$;
revoke all on function public.safari_welcome_tour(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.safari_welcome_tour(uuid,integer) to authenticated;

-- This code is intentionally shown to eligible artists. All other campaign rules
-- and both wallet writes remain in the existing transactional redemption routine.
insert into safari_private.wild_cards(code_hash, tokens, royal_coins)
values (sha256(convert_to('safari','UTF8')),15,2);
alter function public.safari_redeem_wild_card(text) set schema safari_private;
revoke all on function safari_private.safari_redeem_wild_card(text) from public, anon, authenticated, service_role;
create function public.safari_redeem_wild_card(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare receipt jsonb;
begin
  if lower(btrim(p_code)) = 'safari' then
    if not exists (select from safari_private.welcome_tours t join auth.users u on u.id = t.owner_id
      where t.owner_id = auth.uid() and u.is_anonymous is not true) then
      return jsonb_build_object('status','ineligible');
    end if;
    receipt := safari_private.safari_redeem_wild_card(p_code);
    if receipt->>'status' in ('claimed','already_claimed') then
      update safari_private.welcome_tours set step = greatest(step,4) where owner_id = auth.uid();
    end if;
    return receipt;
  end if;
  return safari_private.safari_redeem_wild_card(p_code);
end;
$$;
revoke all on function public.safari_redeem_wild_card(text) from public, anon, authenticated, service_role;
grant execute on function public.safari_redeem_wild_card(text) to authenticated;
notify pgrst, 'reload schema';
commit;
