-- Check legacy and new labels through the artist settings RPC.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id) values(auth.uid());
set local role authenticated;
do $$
declare animal text;
begin
  foreach animal in array array['giraffe','lion','elephant','butterfly','frog','turtle','jellyfish','polar-bear','dodo'] loop
    perform public.safari_save_artist(auth.uid(),'Safari artist',animal);
    assert exists(select from public.safari_artists p where p.owner_id=auth.uid() and p.avatar=animal);
  end loop;
  begin
    perform public.safari_save_artist(auth.uid(),'Safari artist','unrecognized-avatar');
    raise exception 'Unsupported animal avatar accepted';
  exception when check_violation then null; end;
  assert exists(select from public.safari_artists p where p.owner_id=auth.uid() and p.avatar='dodo');
end $$;
reset role;
rollback;
