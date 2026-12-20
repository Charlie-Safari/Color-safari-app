begin;

-- Send lighting through the existing per-turn stream. Both clients can replay
-- the board after a reconnect, with no extra RPC or persistent user setting.
create or replace function safari_private.safari_guess_express(p_action text, p_args jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tier text;
  other_tier text;
  vocabulary_only boolean;
  room safari_private.guess_express_rooms;
  room_code text := upper(trim(coalesce(p_args->>'code', '')));
  stamp timestamptz := clock_timestamp();
  drawer uuid;
  neon boolean;
  active boolean;
  match_complete boolean;
  new_prompt text;
  drawing_artist uuid;
  drawing_name text;
  hint_mask integer;
  points_awarded numeric;
  prompt_definition text;
  round_length interval;
  guess text;
  guess_message text;
  approved_guess text;
  shared_guess text;
  visible_guess text;
  palette text;
  material text;
  rainbow boolean;
  rainbow_offset text;
  continued boolean;
  points jsonb;
  coordinate jsonb;
  batch_id uuid;
  mark jsonb;
  stroke_id uuid;
  result text;
  since integer;
  phase text;
  ink jsonb;
  words text[];
begin
  if pg_column_size(p_args) > 8000 then return jsonb_build_object('error', 'Too much data.'); end if;
  tier := safari_private.guess_express_player_tier(actor);
  if tier is null then
    return jsonb_build_object('error', 'Online play requires an eligible signed-in Color Safari account.');
  end if;
  select exists(select from safari_private.neon_purchases where owner_id = actor) into neon;

  if p_action = 'create' then
    perform pg_advisory_xact_lock(hashtextextended('guess-express:' || actor::text, 0));
    delete from safari_private.guess_express_rooms where code in (
      select r.code from safari_private.guess_express_rooms r where r.expires_at <= stamp
        order by r.expires_at limit 250 for update skip locked
    );
    select * into room from safari_private.guess_express_rooms
      where host = actor and not closed and expires_at > stamp order by created_at desc limit 1;
    if not found then
      if (select count(*) from safari_private.guess_express_rooms
          where host = actor and created_at > stamp - interval '1 minute') >= 3 then
        return jsonb_build_object('error', 'Wait a minute before creating another room.');
      end if;
      insert into safari_private.guess_express_rooms (host) values (actor) returning * into room;
    end if;
  elsif p_action in ('join','state','start','rematch','ink','guess','leave','definition','hint') then
    if room_code !~ '^[0-9A-F]{12}$' then
      return jsonb_build_object('error', 'Enter the 12-character room code.');
    end if;
    if p_action in ('state','definition') then
      select * into room from safari_private.guess_express_rooms where code = room_code;
    else
      select * into room from safari_private.guess_express_rooms where code = room_code for update;
    end if;
    stamp := clock_timestamp();
    if room.code is null or room.expires_at <= stamp then
      return jsonb_build_object('error', 'That room is unavailable. Check the code or start a new room.', 'gone', true);
    end if;

    if p_action = 'join' and actor is distinct from room.host and actor is distinct from room.partner then
      if room.closed or room.partner is not null or safari_private.guess_express_player_tier(room.host) is null then
        return jsonb_build_object('error', 'That room is unavailable. Check the code or start a new room.', 'gone', true);
      end if;
      update safari_private.guess_express_rooms set partner = actor, expires_at = stamp + interval '30 minutes'
        where code = room.code returning * into room;
    end if;
    if actor is distinct from room.host and actor is distinct from room.partner then
      return jsonb_build_object('error', 'That room is unavailable. Check the code or start a new room.', 'gone', true);
    end if;
  else
    return jsonb_build_object('error', 'Action unavailable.');
  end if;

  if room.closed then return jsonb_build_object('phase', 'closed', 'code', room.code); end if;
  other_tier := safari_private.guess_express_player_tier(
    case when actor = room.host then room.partner else room.host end);
  if p_action = 'leave' or (room.partner is not null and other_tier is null) then
    update safari_private.guess_express_rooms set closed = true, prompt = null,
      used_prompts = '{}', guess_word = null
      where code = room.code and not closed;
    if found then
      delete from safari_private.guess_express_ink i where i.room = room.code;
    end if;
    return jsonb_build_object('phase', 'closed', 'code', room.code);
  end if;
  vocabulary_only := tier in ('kinder','explorer') or coalesce(other_tier in ('kinder','explorer'), false);

  drawer := case when room.round % 2 = 1 then room.host else room.partner end;
  active := room.deadline is not null and room.deadline > stamp and not room.solved;
  match_complete := not active and room.round > 0 and room.round % 6 = 0;

  if p_action = 'definition' then
    if not active or room.difficulty <> 'hard' or actor is distinct from drawer
        or p_args->>'round' is distinct from room.round::text then
      return jsonb_build_object('error', 'Only the drawer can open a definition during a Hard turn.');
    end if;
    select p.definition into prompt_definition from safari_private.guess_express_prompts p where p.word = room.prompt;
    if not found then return jsonb_build_object('error', 'A definition is unavailable for this prompt.'); end if;
    return jsonb_build_object('code', room.code, 'round', room.round, 'definition', prompt_definition);
  end if;

  if p_action = 'hint' then
    hint_mask := case p_args->>'hint' when '1' then 1 when '2' then 2 end;
    if not active or actor = drawer or p_args->>'round' is distinct from room.round::text
        or hint_mask is null then
      return jsonb_build_object('error', 'Only the guesser can use a hint during the current turn.');
    end if;
    if (room.hints_used & hint_mask) = 0 then
      update safari_private.guess_express_rooms set hints_used = hints_used | hint_mask
        where code = room.code returning * into room;
    end if;
  end if;

  -- The stored turn number keeps delayed drawing, guesses and hints out of the next turn.
  if room.partner is not null and p_args->>'round' = room.round::text then
    if (p_action = 'start' and not active and actor = (case when room.round % 2 = 0 then room.host else room.partner end))
        or (p_action = 'rematch' and match_complete) then
      select array_agg(p.word) into words
        from safari_private.guess_express_prompts p where p.difficulty = room.difficulty;
      if words is null then
        -- Keep games playable between the schema migration and the vocabulary seed.
        select array_agg(p.word) into words
          from safari_private.guess_express_prompts p where p.difficulty = 'easy';
      end if;
      if cardinality(room.used_prompts) >= cardinality(words) then room.used_prompts := '{}'; end if;
      select word into new_prompt from unnest(words) as word
        where word <> all(room.used_prompts) and word is distinct from room.prompt
        order by random() limit 1;
      round_length := case room.difficulty
        when 'easy' then interval '2 minutes'
        when 'medium' then interval '90 seconds'
        when 'hard' then interval '1 minute'
        when 'advanced' then interval '90 seconds'
        when 'ultimate' then interval '2 minutes'
      end;
      delete from safari_private.guess_express_ink i where i.room = room_code;
      update safari_private.guess_express_rooms set round = room.round + 1, prompt = new_prompt,
        used_prompts = array_append(room.used_prompts, new_prompt), deadline = stamp + round_length,
        expires_at = stamp + interval '30 minutes', solved = false,
        host_score = case when room.round % 6 = 0 then 0 else room.host_score end,
        partner_score = case when room.round % 6 = 0 then 0 else room.partner_score end,
        ink_seq = 0, guess_seq = 0, guess_word = null, guess_at = null, last_guess_attempt_at = null, hints_used = 0
        where code = room.code returning * into room;
      drawer := case when room.round % 2 = 1 then room.host else room.partner end;
      active := true;
    elsif p_action = 'ink' and active and actor = drawer then
      begin
        batch_id := (p_args->>'batch')::uuid;
        stroke_id := (p_args->>'stroke')::uuid;
      exception when invalid_text_representation then
        return jsonb_build_object('error', 'Invalid brush stroke.');
      end;
      if batch_id is null or stroke_id is null then return jsonb_build_object('error', 'Invalid brush stroke.'); end if;

      if not exists(select from safari_private.guess_express_ink i where i.room = room_code and i.batch = batch_id) then
        -- Two-minute rounds need room for continuous brush batches.
        if room.ink_seq >= 1600 then
          return jsonb_build_object('error', 'The drawing board is full for this round.');
        end if;
        if p_args->>'brush' = 'black_light' then
          if not neon or jsonb_typeof(p_args->'enabled') is distinct from 'boolean' then
            return jsonb_build_object('error', 'Black Light requires Neon and a valid switch setting.');
          end if;
          -- No stroke key, so this event cannot become an undo target.
          mark := jsonb_build_object('brush', 'black_light', 'enabled', p_args->'enabled');
        elsif p_args->>'brush' = 'wipe' then
          mark := jsonb_build_object('stroke', stroke_id, 'brush', 'wipe');
        elsif p_args->>'brush' = 'undo' and exists (
          select from safari_private.guess_express_ink i
          where i.room = room_code and i.mark->>'stroke' = stroke_id::text and i.mark->>'brush' <> 'undo'
        ) then
          mark := jsonb_build_object('stroke', stroke_id, 'brush', 'undo');
        else
          palette := p_args->>'brush';
          material := coalesce(p_args->>'material', 'pen');
          rainbow := p_args->'rainbow' is not distinct from 'true'::jsonb and material <> 'eraser';
          rainbow_offset := coalesce(p_args->>'offset', '0');
          continued := p_args->'continued' is not distinct from 'true'::jsonb;
          points := p_args->'points';
          if palette is null or palette not in ('ink','cherry','amber','fern','ocean','violet','neon')
              or (palette = 'neon' and not neon) or coalesce(p_args->>'size', '') not in ('4','9','17')
              or material not in ('pencil','paint','watercolor','pen','crayon','eraser')
              or (rainbow and rainbow_offset !~ '^[0-9]{1,9}(\.[0-9]{1,3})?$')
              or jsonb_typeof(points) is distinct from 'array' then
            return jsonb_build_object('error', 'That brush is unavailable.');
          end if;
          if jsonb_array_length(points) not between 1 and 60 then
            return jsonb_build_object('error', 'Invalid brush stroke.');
          end if;
          for coordinate in select value from jsonb_array_elements(points) loop
            if jsonb_typeof(coordinate) is distinct from 'array' then
              return jsonb_build_object('error', 'Invalid brush stroke.');
            end if;
            if jsonb_array_length(coordinate) <> 2 or
                coalesce(coordinate->>0, '') !~ '^(1000|[0-9]{1,3})$' or
                coalesce(coordinate->>1, '') !~ '^(1000|[0-9]{1,3})$' or
                jsonb_typeof(coordinate->0) <> 'number' or jsonb_typeof(coordinate->1) <> 'number' then
              return jsonb_build_object('error', 'Invalid brush stroke.');
            end if;
          end loop;
          mark := jsonb_build_object('stroke', stroke_id, 'brush', palette, 'size', (p_args->>'size')::integer,
            'material', material, 'rainbow', rainbow, 'continued', continued, 'points', points,
            'offset', case when rainbow then rainbow_offset::numeric else 0 end);
        end if;
        insert into safari_private.guess_express_ink (room, round, seq, batch, mark)
          values (room.code, room.round, room.ink_seq + 1, batch_id, mark);
        update safari_private.guess_express_rooms set ink_seq = ink_seq + 1
          where code = room.code returning * into room;
      end if;
    elsif p_action = 'guess' and active and actor <> drawer then
      guess_message := btrim(regexp_replace(p_args->>'word', '[[:space:][:cntrl:]]+', ' ', 'g'));
      if coalesce(guess_message, '') = '' then
        result := 'empty';
      elsif char_length(guess_message) > 60 then
        result := 'too_long';
      else
        select p.word into approved_guess from safari_private.guess_express_prompts p
          where safari_private.guess_express_guess_key(p.word) = safari_private.guess_express_guess_key(guess_message);
        result := safari_private.guess_express_filter(guess_message,
          coalesce(lower(guess_message) = lower(approved_guess), false));
      end if;
      if result is null and coalesce(room.last_guess_attempt_at, room.guess_at) > stamp - interval '700 milliseconds' then
        result := 'wait';
      end if;
      if result is null then
        guess := regexp_replace(lower(guess_message), '[[:space:]-]+', ' ', 'g');
        if safari_private.guess_express_guess_key(guess) <> safari_private.guess_express_guess_key(room.prompt) then
          guess := case guess
            when 'bike' then 'bicycle' when 'airplane' then 'plane' when 'aeroplane' then 'plane'
            when 'bunny' then 'rabbit' when 'doughnut' then 'donut' when 'cupcake' then 'cake'
            when 'phone' then 'telephone' when 'motorcar' then 'car' when 'football' then 'soccer ball'
            when 'paint brush' then 'paintbrush' when 'water melon' then 'watermelon'
            when 'sea shell' then 'shell' else guess end;
        end if;
        result := case when safari_private.guess_express_guess_key(guess) = safari_private.guess_express_guess_key(room.prompt)
          then 'correct' else 'miss' end;

        -- Use the library's text for both seats. Unlisted guesses never enter shared state.
        shared_guess := case
          when not vocabulary_only then guess_message
          when result = 'correct' then room.prompt
          else approved_guess
        end;
        if shared_guess is null then result := 'private_miss'; end if;

        points_awarded := case
          when result <> 'correct' then 0
          when (room.hints_used & 2) <> 0 then 0.5
          when (room.hints_used & 1) <> 0 then 1
          else 2
        end;
        update safari_private.guess_express_rooms set
          last_guess_attempt_at = stamp,
          guess_seq = guess_seq + case when shared_guess is not null then 1 else 0 end,
          guess_at = case when shared_guess is not null then stamp else guess_at end,
          guess_word = coalesce(shared_guess, guess_word), solved = (result = 'correct'),
          host_score = host_score + case when actor = host then points_awarded else 0 end,
          partner_score = partner_score + case when actor = partner then points_awarded else 0 end
          where code = room.code returning * into room;
        active := not room.solved;
      end if;
    end if;
  end if;

  phase := case when room.partner is null then 'waiting' when room.round = 0 then 'ready'
                when active then 'drawing' when room.solved then 'solved' else 'timeout' end;
  since := case when p_args->>'round' = room.round::text and (p_args->>'since') ~ '^[0-9]{1,4}$'
    then (p_args->>'since')::integer else 0 end;
  select coalesce(jsonb_agg(i.mark || jsonb_build_object('seq', i.seq, 'batch', i.batch) order by i.seq), '[]')
    into ink from safari_private.guess_express_ink i where i.room = room.code and i.round = room.round and i.seq > since and i.seq <= room.ink_seq;
  if stamp - room.guess_at < interval '3 seconds' then
    visible_guess := room.guess_word;
    if vocabulary_only then
      -- A change to the account's age group must not expose a previously submitted free-text guess.
      select p.word into visible_guess from safari_private.guess_express_prompts p where p.word = room.guess_word;
    end if;
  end if;

  if room.partner is not null then
    drawing_artist := case when room.round = 0 then room.host else drawer end;
    drawing_name := case when tier in ('kinder','explorer') then 'Safari artist'
      else safari_private.guess_express_lobby_title(drawing_artist) end;
  end if;

  return jsonb_build_object(
    'phase', phase, 'code', room.code, 'round', room.round, 'host', actor = room.host,
    'drawing', actor = drawer, 'drawer_name', drawing_name,
    'brush_tools', true, 'black_light_tools', true, 'difficulty', room.difficulty, 'vocabulary_only', vocabulary_only,
    'hints_used', case when active and actor <> drawer then room.hints_used end,
    'hint_letters', case when active and actor <> drawer and (room.hints_used & 1) <> 0
      then safari_private.guess_express_hint(room.prompt, 1) end,
    'hint_word', case when active and actor <> drawer and (room.hints_used & 2) <> 0
      then safari_private.guess_express_hint(room.prompt, 2) end,
    'match_over', not active and room.round > 0 and room.round % 6 = 0,
    'next_drawer', actor = case when room.round % 2 = 0 then room.host else room.partner end,
    'prompt', case when actor = drawer or phase in ('solved','timeout') then room.prompt end,
    'remaining_ms', case when active then floor(extract(epoch from (room.deadline - stamp)) * 1000) else 0 end,
    'your_score', case when actor = room.host then room.host_score else room.partner_score end,
    'their_score', case when actor = room.host then room.partner_score else room.host_score end,
    'guess', case when visible_guess is not null
      then jsonb_build_object('seq', room.guess_seq, 'word', visible_guess, 'correct', room.solved) end,
    'result', result, 'neon', neon, 'ink', ink
  );
end;
$$;

revoke all on function safari_private.safari_guess_express(text,jsonb) from public, anon, authenticated, service_role;

commit;
