begin;
select set_config('test.existing',gen_random_uuid()::text,true);
select set_config('test.early',gen_random_uuid()::text,true);
select set_config('test.late',gen_random_uuid()::text,true);
select set_config('test.adult',gen_random_uuid()::text,true);
select set_config('test.anon',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data,is_anonymous) values
  (current_setting('test.existing')::uuid,'existing@example.invalid','{}','{"signup_age_tier":"explorer"}',false),
  (current_setting('test.adult')::uuid,'adult@example.invalid','{"signup_age_tier":"seeker"}','{"signup_age_tier":"kinder"}',false),
  (current_setting('test.anon')::uuid,'anon@example.invalid','{}','{}',true);

do $$
declare
  early_alias text := repeat('a',64)||'@accounts.colorsafari.invalid';
  late_alias text := repeat('b',64)||'@accounts.colorsafari.invalid';
  another_alias text := repeat('c',64)||'@accounts.colorsafari.invalid';
  unused_alias text := repeat('d',64)||'@accounts.colorsafari.invalid';
  meta jsonb;
  ticket uuid;
begin
  assert not has_function_privilege('anon','public.safari_exit_code(uuid,text,text)','execute');
  assert not has_function_privilege('authenticated','public.safari_prepare_exit_code(text,text)','execute');
  assert not has_table_privilege('authenticated','safari_private.exit_codes','select,insert,update,delete');
  assert not has_table_privilege('service_role','safari_private.exit_code_setups','select,insert,update,delete');
  assert not exists(select from safari_private.exit_codes), 'An existing user was enrolled';
  ticket := public.safari_prepare_exit_code(early_alias,'001');
  meta := jsonb_build_object('safari_username_alias',early_alias,'signup_age_tier','kinder','safari_exit_setup',ticket);
  insert into auth.users(id,email,raw_app_meta_data) values(current_setting('test.early')::uuid,early_alias,meta);
  -- GoTrue replay cannot overwrite the credential, and the marker never reaches stored metadata.
  update auth.users set raw_app_meta_data=meta where id=current_setting('test.early')::uuid;
  assert not exists(select from safari_private.exit_code_setups where alias=early_alias);
  assert not exists(select from auth.users where raw_app_meta_data ? 'safari_exit_setup');
  assert (select code_hash ~ '^\$2' and extensions.crypt('001',code_hash)=code_hash
          from safari_private.exit_codes where owner_id=current_setting('test.early')::uuid);
  ticket := public.safari_prepare_exit_code(late_alias,'777');
  meta := jsonb_build_object('safari_username_alias',late_alias,'signup_age_tier','explorer','safari_exit_setup',ticket);
  insert into auth.users(id,email) values(current_setting('test.late')::uuid,late_alias);
  update auth.users set raw_app_meta_data=meta where id=current_setting('test.late')::uuid;
  assert not exists(select from safari_private.exit_code_setups where alias=late_alias);
  assert not exists(select from auth.users where raw_app_meta_data ? 'safari_exit_setup');
  perform public.safari_prepare_exit_code(early_alias,'123');
  assert not exists(select from safari_private.exit_code_setups where alias=early_alias), 'duplicate username generated a replacement';
  ticket := public.safari_prepare_exit_code(unused_alias,'999');
  begin
    insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),another_alias,
      jsonb_build_object('safari_username_alias',another_alias,'signup_age_tier','kinder','safari_exit_setup',ticket));
    raise exception 'Used another signup’s ticket';
  exception when invalid_parameter_value then null; end;
  begin
    insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),unused_alias,
      jsonb_build_object('safari_username_alias',unused_alias,'signup_age_tier','seeker','safari_exit_setup',ticket));
    raise exception 'Enrolled older tier through signup';
  exception when invalid_parameter_value then null; end;
  update safari_private.exit_code_setups set expires_at=clock_timestamp()-interval '1 minute' where alias=unused_alias;
  begin
    insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),unused_alias,
      jsonb_build_object('safari_username_alias',unused_alias,'signup_age_tier','kinder','safari_exit_setup',ticket));
    raise exception 'Used an expired ticket';
  exception when invalid_parameter_value then null; end;
  assert not exists(select from auth.users where email in (unused_alias,another_alias)), 'Failed enrollment created an unprotected account';
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.existing'),true);
do $$
declare
  artist uuid := auth.uid(); other uuid := current_setting('test.early')::uuid;
  malformed text;
begin
  assert public.safari_exit_code(artist,'status')='off';
  foreach malformed in array array['','00','0000','3e2',' 00','１２３',E'123\n',null] loop
    begin
      perform public.safari_exit_code(artist,'enable',malformed);
      raise exception 'Malformed code accepted';
    exception when invalid_parameter_value then null; end;
  end loop;
  begin
    perform public.safari_exit_code(other,'disable','001');
    raise exception 'Modified another account';
  exception when insufficient_privilege then null; end;
  assert public.safari_exit_code(artist,'enable','010')='on';
  assert public.safari_exit_code(artist,'enable','111')='already_on';
  assert public.safari_exit_code(artist,'disable','111')='wrong';
  assert public.safari_exit_code(artist,'status')='on';
  assert public.safari_exit_code(artist,'verify','010')='ok';
  assert public.safari_exit_code(artist,'disable','010')='off';
  assert public.safari_exit_code(artist,'enable','010')='on';
  assert public.safari_exit_code(artist,'disable','010')='off';
  assert public.safari_exit_code(artist,'enable','000')='on';
  assert public.safari_exit_code(artist,'verify','010')='wrong';
  for i in 1..3 loop assert public.safari_exit_code(artist,'disable','333')='wrong'; end loop;
  assert public.safari_exit_code(artist,'verify','444')='locked';
  assert public.safari_exit_code(artist,'disable','000')='locked';
  assert public.safari_exit_code(artist,'enable','000')='already_on';
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.safari_exit_code(other,'status')='on';
  assert public.safari_exit_code(other,'verify','001')='ok';
  assert public.safari_exit_code(other,'disable','001')='off';
  other := current_setting('test.late')::uuid;
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.safari_exit_code(other,'verify','777')='ok';
  other := current_setting('test.adult')::uuid;
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.safari_exit_code(other,'status')='ineligible';
  assert public.safari_exit_code(other,'enable','123')='ineligible';
  other := current_setting('test.anon')::uuid;
  perform set_config('request.jwt.claim.sub',other::text,true);
  begin
    perform public.safari_exit_code(other,'status');
    raise exception 'Guest accessed exit settings';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
do $$ begin
  assert not exists(select from safari_private.exit_codes where owner_id=current_setting('test.early')::uuid),
    'Disabled account retained a credential';
  update safari_private.exit_codes set retry_at=now()-interval '1 second' where owner_id=current_setting('test.existing')::uuid;
  perform set_config('request.jwt.claim.sub',current_setting('test.existing'),true);
  assert public.safari_exit_code(auth.uid(),'disable','000')='off';
end $$;
set constraints all immediate;
rollback;
