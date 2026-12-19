begin;
insert into auth.users(id,email,raw_app_meta_data)
select ('28000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
  'official-and-royal-'||n||'@example.invalid','{"signup_age_tier":"seeker"}'
from generate_series(1,11) as fixture(n);

-- Test a future protected book page without publishing one or using existing users.
insert into safari_private.official_book_catalog(page_key,paid) values('jungle-safari:test-paid',true);
update safari_private.exchange_accounts set royal_coins=2
where owner_id='28000000-0000-4000-8000-000000000002';

set local role authenticated;
do $$
declare
  artist constant uuid := '28000000-0000-4000-8000-000000000001';
  reader constant uuid := '28000000-0000-4000-8000-000000000002';
  page constant text := 'jungle-safari:test-paid';
  post uuid := gen_random_uuid();
  original uuid := gen_random_uuid();
  art constant text := 'data:image/jpeg;base64,/9j/12345678901234567890';
  source constant text := 'data:image/png;base64,iVBORw0KGgoSOURCE123456789';
  draft jsonb := jsonb_build_object('id',gen_random_uuid(),'bookId','uploaded-'||original,'page',0,
    'kind','draft','colorableTemplate',true,'art',art,'thumbnail',art,'title','New outline','tags','[]'::jsonb,
    'drawing',jsonb_build_object('ink',source,'fills',source));
  fixture_id uuid;
  original_balance integer;
begin
  perform set_config('request.jwt.claim.sub',artist::text,true);
  assert public.safari_official_book_access(artist,'jungle-safari:jungle-hide-and-seek','status')->>'access'='owned';
  assert public.safari_official_book_access(artist,'unknown:page','rent')->>'access'='unavailable';
  assert public.safari_official_book_access(artist,page,'status')->>'access'='locked';
  original_balance := (public.safari_exchange_status()->>'balance_quarters')::integer;
  assert public.safari_official_book_access(artist,page,'rent')->>'access'='rented';
  assert public.safari_official_book_access(artist,page,'rent')->>'access'='rented';
  assert (public.safari_exchange_status()->>'balance_quarters')::integer = original_balance-4;
  begin
    perform public.safari_official_book_access(reader,page,'own');
    raise exception 'Other artist could be charged.';
  exception when raise_exception then
    assert sqlerrm <> 'Other artist could be charged.';
  when insufficient_privilege then null;
  end;

  perform public.safari_add_uploaded_page(artist,original,source,120,120,draft);
  perform public.safari_publish_artwork(artist,(draft-'drawing') || jsonb_build_object('id',post,'kind','post'),true);
  perform public.safari_react_to_post(artist,post,'heart');

  perform set_config('request.jwt.claim.sub',reader::text,true);
  assert public.safari_official_book_access(reader,page,'status')->>'access'='locked';
  assert public.safari_official_book_access(reader,page,'own')->>'access'='owned';
  assert public.safari_official_book_access(reader,page,'own')->>'access'='owned';
  assert (public.safari_exchange_status()->>'royal_coins')::integer=1;

  assert exists(select from public.safari_home_feed(artist) where id=post and allow_template and not color_this_ready);
  assert not exists(select from public.safari_shared_template(artist,post));
  begin
    perform public.safari_save_color_this(reader,artist,post);
    raise exception 'Unqualified page was saved.';
  exception when no_data_found then null;
  end;

  for n in 2..10 loop
    fixture_id := ('28000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
    perform set_config('request.jwt.claim.sub',fixture_id::text,true);
    perform public.safari_react_to_post(artist,post,'heart');
    perform public.safari_react_to_post(artist,post,'sparkle');
  end loop;
  assert not exists(select from public.safari_shared_template(artist,post));
  assert exists(select from public.safari_home_post(artist,post) where not color_this_ready);

  perform set_config('request.jwt.claim.sub','28000000-0000-4000-8000-000000000011',true);
  perform public.safari_react_to_post(artist,post,'heart');
  assert exists(select from public.safari_home_feed(artist) where id=post and color_this_ready);
  assert exists(select from public.safari_home_post(artist,post) where color_this_ready);
  assert exists(select from public.safari_shared_template(artist,post) where image=source);
  assert public.safari_save_color_this(auth.uid(),artist,post) is not null;
  perform set_config('request.jwt.claim.sub',artist::text,true);
  perform public.safari_set_template_sharing(artist,post,1,false);
  perform set_config('request.jwt.claim.sub',reader::text,true);
  assert not exists(select from public.safari_shared_template(artist,post));
end;
$$;
reset role;

do $$
declare
  artist constant uuid := '28000000-0000-4000-8000-000000000001';
  start_date constant date := date '2026-12-14';
begin
  assert safari_private.royal_cycle_start(date '2027-01-04') = start_date;
  assert safari_private.royal_cycle_start(date '2027-01-11') = start_date+28;
  assert safari_private.royal_wheel_pattern(0) = array[5,1,1,1];
  assert safari_private.royal_wheel_pattern(9) = array[5,1,1,1];
  assert safari_private.royal_wheel_pattern(10) = array[4,2,1,1];
  assert safari_private.royal_wheel_pattern(29) = array[4,2,1,1];
  assert safari_private.royal_wheel_pattern(30) = array[2,1,1,0];
  assert safari_private.royal_wheel_pattern(99) = array[2,1,1,0];
  assert not has_function_privilege('authenticated','safari_private.award_royal_wheel(uuid,date)','execute');
  assert not has_table_privilege('authenticated','safari_private.royal_wheel_cycles','select');

  insert into safari_private.royal_wheel_cycles(owner_id,cycle_start,prizes)
    values(artist,start_date,array[1,1,5,1]);
  for n in 0..3 loop
    perform safari_private.award_royal_wheel(artist,start_date+7*n);
    perform safari_private.award_royal_wheel(artist,start_date+7*n);
  end loop;
  assert (select sum(royal_coins)=8 and count(*)=4 from safari_private.royal_wheel_receipts where owner_id=artist);
  assert (select royal_coins=8 from safari_private.exchange_accounts where owner_id=artist);
  insert into safari_private.royal_wheel_cycles(owner_id,cycle_start,prizes)
    values(artist,start_date+28,array[4,2,1,1]);
  assert safari_private.award_royal_wheel(artist,start_date+28)=4;
  assert (select royal_coins=12 from safari_private.exchange_accounts where owner_id=artist);
end;
$$;
rollback;
