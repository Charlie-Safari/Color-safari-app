begin;

alter table safari_private.guess_express_rooms
  add column difficulty text not null default 'easy'
    check (difficulty in ('easy','medium','hard','advanced','ultimate'));

create index guess_express_active_partner on safari_private.guess_express_rooms(partner)
  where partner is not null and not closed;

-- The lobby selection controls the timer, prompt pool, and Hard drawer definitions.
create or replace function public.safari_guess_express(p_action text, p_args jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tier text;
  difficulty_choice text := coalesce(p_args->>'difficulty', 'easy');
  target text := upper(trim(coalesce(p_args->>'code', '')));
  stamp timestamptz := clock_timestamp();
  room safari_private.guess_express_rooms;
  previous_host uuid;
  snapshot jsonb;
  wants_lock boolean;
  pin text;
  bytes bytea;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  unavailable constant jsonb := '{"error":"That lobby is unavailable. Refresh the list or check your code.","gone":true}';
begin
  if pg_column_size(p_args) > 8000 then return jsonb_build_object('error', 'Too much data.'); end if;

  -- Game turns continue through the existing member-only implementation.
  if p_action in ('start','rematch','ink','guess','leave','definition') then
    return safari_private.safari_guess_express(p_action, p_args);
  end if;

  select raw_app_meta_data->>'signup_age_tier' into tier
    from auth.users where id = actor and is_anonymous is not true;
  if tier is null or tier not in ('adventurer','seeker','guide') then
    return jsonb_build_object('error', 'Online play requires a signed-in Color Safari account aged 13 or older.');
  end if;

  if p_action = 'lobby_list' then
    return (
      select jsonb_build_object('lobbies', coalesce(jsonb_agg(
        jsonb_build_object('id', r.code, 'title', safari_private.guess_express_lobby_title(r.host),
          'yours', r.host = actor, 'difficulty', r.difficulty)
        order by r.created_at, r.code), '[]'))
      from safari_private.guess_express_rooms r join auth.users u on u.id = r.host
      where r.lobby_mode = 'open' and r.partner is null and not r.closed
        and r.expires_at > stamp and r.lobby_seen_at > stamp - interval '45 seconds'
        and u.is_anonymous is not true and
        case when tier = 'adventurer' then u.raw_app_meta_data->>'signup_age_tier' = 'adventurer'
             else u.raw_app_meta_data->>'signup_age_tier' in ('seeker','guide') end
    );
  elsif p_action in ('create','open_lobby') then
    if p_action = 'open_lobby' and difficulty_choice not in ('easy','medium','hard','advanced','ultimate') then
      return jsonb_build_object('error', 'Choose Easy, Medium, Hard, Advanced, or Ultimate.');
    end if;
    snapshot := safari_private.safari_guess_express('create', p_args);
    if snapshot ? 'error' or snapshot->>'phase' <> 'waiting' then return snapshot; end if;
    target := snapshot->>'code';
    select * into room from safari_private.guess_express_rooms r where r.code = target for update;
    if p_action = 'open_lobby' and room.partner is null and not room.closed and room.lobby_mode <> 'locked' then
      update safari_private.guess_express_rooms r set
        lobby_mode = 'open', lobby_seen_at = stamp, expires_at = stamp + interval '30 minutes',
        difficulty = case when r.lobby_mode = 'legacy' then difficulty_choice else r.difficulty end
        where r.code = target;
    elsif p_action = 'create' and room.lobby_mode <> 'legacy' then
      return jsonb_build_object('error', 'Update Color Safari to open your current lobby.');
    end if;
    snapshot := safari_private.safari_guess_express('state', jsonb_build_object('code', target));
  elsif p_action in ('join_random','find_adventure') then
    perform pg_advisory_xact_lock(hashtextextended('guess-express-random:' || actor::text, 0));
    if p_action = 'find_adventure' then
      select * into room from safari_private.guess_express_rooms r where r.code = target for update;
      if room.code is null or (actor is distinct from room.host and actor is distinct from room.partner) then
        return unavailable;
      end if;
      previous_host := case when actor = room.host then room.partner else room.host end;
      if not room.closed then
        perform safari_private.safari_guess_express('leave', jsonb_build_object('code', room.code));
      end if;
    end if;

    stamp := clock_timestamp();
    -- Reopen an already claimed seat if a previous response was lost.
    select * into room from safari_private.guess_express_rooms r
      where r.partner = actor and r.host is distinct from previous_host and not r.closed and r.expires_at > stamp
      order by r.created_at desc limit 1 for update;
    if found then
      target := room.code;
      snapshot := safari_private.safari_guess_express('state', jsonb_build_object('code', target));
    else
      select r.* into room from safari_private.guess_express_rooms r join auth.users u on u.id = r.host
        where r.host <> actor and r.host is distinct from previous_host
          and r.lobby_mode = 'open' and r.partner is null and not r.closed
          and r.expires_at > stamp and r.lobby_seen_at > stamp - interval '45 seconds'
          and u.is_anonymous is not true and
          case when tier = 'adventurer' then u.raw_app_meta_data->>'signup_age_tier' = 'adventurer'
               else u.raw_app_meta_data->>'signup_age_tier' in ('seeker','guide') end
        order by random() limit 1 for update of r skip locked;
      if not found then return jsonb_build_object('no_open_lobby', true); end if;
      target := room.code;
      snapshot := safari_private.safari_guess_express('join', jsonb_build_object('code', target));
    end if;
  elsif p_action in ('join_open','join_locked','join') then
    if p_action = 'join_locked' then
      if target !~ '^[A-HJ-NP-Z2-9]{5}$' then return unavailable; end if;
      insert into safari_private.guess_express_join_limits as limit_row(artist, window_start, attempts)
        values (actor, stamp, 1)
        on conflict (artist) do update set
          window_start = case when limit_row.window_start <= stamp - interval '1 minute'
            then stamp else limit_row.window_start end,
          attempts = case when limit_row.window_start <= stamp - interval '1 minute'
            then 1 else limit_row.attempts + 1 end
        where limit_row.window_start <= stamp - interval '1 minute' or limit_row.attempts < 12;
      if not found then
        return jsonb_build_object('error', 'Too many code attempts. Try again in a minute.');
      end if;
      select * into room from safari_private.guess_express_rooms r where r.lobby_pin = target for update;
    else
      if target !~ '^[0-9A-F]{12}$' then return unavailable; end if;
      select * into room from safari_private.guess_express_rooms r where r.code = target for update;
      if room.lobby_mode <> (case when p_action = 'join_open' then 'open' else 'legacy' end) then
        return unavailable;
      end if;
      if p_action = 'join_open' and actor is distinct from room.host and actor is distinct from room.partner
          and room.lobby_seen_at <= clock_timestamp() - interval '45 seconds' then
        return unavailable;
      end if;
    end if;
    if room.code is null or room.closed then return unavailable; end if;
    target := room.code;
    -- The original join validates the host's age group and claims the second
    -- seat while this transaction still holds the lobby lock.
    snapshot := safari_private.safari_guess_express('join', jsonb_build_object('code', target));
  elsif p_action = 'set_lobby_lock' then
    if jsonb_typeof(p_args->'locked') is distinct from 'boolean' then
      return jsonb_build_object('error', 'Choose whether to lock the lobby.');
    end if;
    wants_lock := (p_args->>'locked')::boolean;
    select * into room from safari_private.guess_express_rooms r where r.code = target for update;
    stamp := clock_timestamp();
    if room.host is distinct from actor or room.closed or room.expires_at <= stamp then return unavailable; end if;

    if room.partner is null then
      if wants_lock and room.lobby_mode <> 'locked' then
        for attempt in 1..6 loop
          bytes := extensions.gen_random_bytes(5);
          select string_agg(substr(alphabet, 1 + (get_byte(bytes, i) & 31), 1), '' order by i)
            into pin from generate_series(0, 4) i;
          begin
            update safari_private.guess_express_rooms r set lobby_mode = 'locked', lobby_pin = pin
              where r.code = target;
            exit;
          exception when unique_violation then
            if attempt = 6 then
              return jsonb_build_object('error', 'Could not generate a code. Try locking the lobby again.');
            end if;
          end;
        end loop;
      elsif not wants_lock then
        update safari_private.guess_express_rooms r set lobby_mode = 'open', lobby_pin = null, lobby_seen_at = stamp
          where r.code = target;
      end if;
    end if;
    snapshot := safari_private.safari_guess_express('state', p_args);
  elsif p_action = 'state' then
    snapshot := safari_private.safari_guess_express('state', p_args);
    if snapshot->>'phase' = 'waiting' and (snapshot->>'host')::boolean then
      update safari_private.guess_express_rooms r set lobby_seen_at = stamp, expires_at = stamp + interval '30 minutes'
        where r.code = target and r.lobby_mode = 'open' and not r.closed and r.partner is null
          and r.lobby_seen_at < stamp - interval '10 seconds';
    end if;
  else
    return jsonb_build_object('error', 'Action unavailable.');
  end if;

  if snapshot->>'phase' in ('waiting','ready') then
    select * into room from safari_private.guess_express_rooms r where r.code = target;
    return snapshot || jsonb_build_object(
      'lobby_title', safari_private.guess_express_lobby_title(room.host),
      'lobby_mode', room.lobby_mode,
      'difficulty', room.difficulty,
      'lobby_pin', case when room.host = actor and room.partner is null then room.lobby_pin end
    );
  end if;
  return snapshot;
end;
$$;

revoke all on function public.safari_guess_express(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.safari_guess_express(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
