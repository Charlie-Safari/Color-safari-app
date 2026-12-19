begin;

alter table safari_private.guess_express_rooms add column last_guess_attempt_at timestamptz;

-- Verified parent permission for sharing live drawings belongs in protected Auth app metadata.
-- Guess Express never sets it from a nickname, age selection, or player request.
create function safari_private.guess_express_player_tier(p_artist uuid)
returns text language sql stable set search_path = '' as $$
  select u.raw_app_meta_data->>'signup_age_tier'
  from auth.users u
  where u.id = p_artist and u.is_anonymous is not true
    and (
      u.raw_app_meta_data->>'signup_age_tier' in ('adventurer','seeker','guide')
      or (u.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer')
        and u.raw_app_meta_data->'guess_express_parent_permission' = 'true'::jsonb)
    );
$$;

create or replace function safari_private.guess_express_lobby_title(p_host uuid)
returns text language sql stable set search_path = '' as $$
  select case when u.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer') then 'Safari artist'
    else coalesce(
      case when strpos(u.raw_user_meta_data->>'username', '@') = 0 then
        nullif(left(btrim(regexp_replace(u.raw_user_meta_data->>'username', '[[:cntrl:]]', '', 'g')), 40), '') end,
      case when strpos(a.display_name, '@') = 0 then
        nullif(left(btrim(regexp_replace(a.display_name, '[[:cntrl:]]', '', 'g')), 40), '') end,
      'Safari artist'
    ) end
  from auth.users u left join public.safari_artists a on a.owner_id = u.id where u.id = p_host;
$$;

revoke all on function safari_private.guess_express_player_tier(uuid),
  safari_private.guess_express_lobby_title(uuid) from public, anon, authenticated, service_role;

-- Return a decision only. Unpublished guesses never enter the room's chat state.
create function safari_private.guess_express_filter(p_text text, p_exact_prompt boolean)
returns text language plpgsql immutable set search_path = '' as $$
declare
  plain text;
  words text;
  letter_text text;
  contact_digits text;
  digit_words constant text[] := array['zero|oh','one','two','three','four','five','six','seven','eight','nine'];
begin
  plain := lower(normalize(p_text, NFKD));
  plain := regexp_replace(plain,
    U&'[\00AD\0300-\036F\200B-\200F\202A-\202E\2060-\206F\FEFF]', '', 'g');
  plain := translate(plain, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  -- Common lookalikes and numeric substitutions are for matching only.
  letter_text := translate(replace(translate(plain, '’', ''''), '''', ''), 'аеосхіјкмртυνɑɡ', 'aeocxijkmptyvag');
  letter_text := translate(letter_text, '013457@$!+8269', 'oieastasitbzgg');
  words := btrim(regexp_replace(letter_text, '[^a-z0-9]+', ' ', 'g'));
  -- Check ordinary word boundaries and also runs spelled out one letter at a time.
  words := words || ' / ' || regexp_replace(words, $spaced$(?<=\m[a-z]) (?=[a-z]\M)$spaced$, '', 'g');

  if words ~ $slur$(?x)
    \m(n[ ]*[ie]+[ ]*[gq]+[ ]*[gq]+[ ]*([ae]+[ ]*r?[ ]*s?|[uh]+[ ]*s?)
       |n[ ]*i+[ ]*[gq]+[ ]*a+[ ]*s?|n[ ]*[ie]+[ ]*[gq]+[ ]*r+[ ]*s?
       |n[ ]*[ie]+[ ]*[gq]+[ ]*[gq]+
       |n[ ]?word|negroes|coon(s)?|jigaboo(s)?|darkie(s)?
       |porch[ ]*monkey(s)?|wet[ ]*back(s)?|beaner(s)?|spic(s|k|ks)?
       |ch[ ]*i[ ]*n[ ]*k[ ]*s?|gook(s)?|zipper[ ]*head(s)?
       |rag[ ]*head(s)?|towel[ ]*head(s)?|sand[ ]*n[ ]*word
       |k[ ]*i[ ]*k[ ]*e[ ]*s?|hebe(s)?|red[ ]*skin(s)?|squaw(s)?|paki(s)?|kraut(s)?)\M
    $slur$ or plain ~ $masked$\mn\*{2,}[gq]*(er|a|as|ers)\M$masked$
    or plain ~ $masked$\mn([[:space:][:punct:]]+)[gq][[:space:][:punct:]]*[gq]([[:space:][:punct:]]*[ae]r?s?)?\M$masked$
    or plain ~ $masked$\mn[*_]{2,}($|[^[:alnum:]])$masked$ then
    return 'flagged';
  end if;

  contact_digits := plain;
  if plain ~ $digits$\m(zero|oh|one|two|three|four|five|six|seven|eight|nine)\M$digits$ then
    for pos in 1..10 loop
      contact_digits := regexp_replace(contact_digits, '\m(' || digit_words[pos] || ')\M', (pos - 1)::text, 'g');
    end loop;
  end if;

  if strpos(plain, '@') > 0 or plain ~ $contact$(?x)
    ://|\mwww\M|\m[[:alnum:]_-]+[ ]*([.]|[ ]dot[ ])[ ]*(com|net|org|io|gg|app|co|me|edu|gov|uk|tv|ly|link|xyz|info|us|ca|de|fr|au)\M
    |\m(dm|text|message|email|call|add|follow|friend|contact|snap|ping|reach)[ ]+(me|you)[ ]*(at|on)?\M
    |\m(phone[ ]*number|email[ ]*address|social[ ]*handle|my[ ]*(username|handle|email|number|tag|snap)|link[ ]*in[ ]*(my[ ]*)?bio)\M
    |\m(insta|ig|instagram|tiktok|snapchat|discord|whatsapp|telegram|signal|twitter|facebook|reddit|twitch|youtube|roblox|imessage)[ ]+([:=][ ]*|is[ ]+)?[[:alnum:]_]
    |\m(send|share|give)[ ]+(me[ ]+)?(your|my|ur)[ ]+(number|email|handle|username|tag|snap|contact)\M
    $contact$ or contact_digits ~ '[0-9]([[:space:].()+-]*[0-9]){6,}' then
    return 'contact';
  end if;

  if words ~ $language$(?x)
    \m(f+[ ]*[uv]+[ ]*c*[ ]*[kq][a-z]*|ph[ ]*u+[ ]*c*[ ]*[kq][a-z]*
       |f[ ]*a+[ ]*k(a|er|ers|ing|in|ed|s|ery|ary)?|f[ ]*e+[ ]*c[ ]*k[a-z]*
       |f[ ]*r[ ]*i[ ]*c?[ ]*k[a-z]*|f[ ]*o+[ ]*c[ ]*k[a-z]*
       |s[ ]*h[ ]*(i+|e|ei+)[ ]*t+(e|es|ed|s|ty|tier|tiest|ting|head[s]?|show[s]?|bag[s]?|face[d]?)?
       |s[ ]*h[ ]*a[ ]*t|p[ ]*o+[ ]*o[ ]*p[a-z]*|p[ ]*o+[ ]*p(s|ed|ing)?
       |p[ ]*i[ ]*s[ ]*s[a-z]*|d[ ]*a+[ ]*m[ ]*n[a-z]*|h[ ]*e+[ ]*l[ ]*l|bull[ ]*s[ ]*h[ ]*i[ ]*t
       |bi+[ ]*t[ ]*c[ ]*h[a-z]*|be+[ ]*a+[ ]*t[ ]*c[ ]*h[a-z]*|b[ ]*a[ ]*s[ ]*t[ ]*a[ ]*r[ ]*d[s]?
       |a[ ]*s[ ]*s([ ]*hole[s]?|wipe[s]?|hat[s]?)?|dumb[ ]*ass|jack[ ]*ass|bad[ ]*ass
       |c[ ]*u[ ]*n[ ]*t[s]?|twat[s]?|dick[s]?|dickhead[s]?|cock[s]?|wank[a-z]*|bollocks|bugger[a-z]*
       |slut[s]?|whor(e|es|ing)|skank[s]?|thot[s]?|fag(got[s]?)?|dyke[s]?|trann(y|ies)
       |fat[ ]*ass|retard[a-z]*|kill[ ]*(yourself|urself)|kys|go[ ]*die|suck[ ]*it
       |s[ ]*e+[ ]*x[a-z]*|s[ ]*e+[ ]*g[ ]*g[ ]*s|s[ ]*e+[ ]*k[ ]*s
       |p[ ]*o+[ ]*r[ ]*n[a-z]*|p[ ]*r[ ]*o+[ ]*n[a-z]*|n[ ]*s[ ]*f[ ]*w
       |nude[s]?|naked|boob[a-z]*|titt[a-z]*|penis|vagina|genital[a-z]*|boner[s]?|orgasm[a-z]*|masturbat[a-z]*
       |hentai|only[ ]*fans|fetish[a-z]*|kink[y]?|b[ ]*d[ ]*s[ ]*m|bondage|dom[ ]*sub
       |furr(y|ie[s]?|ies|sona[s]?)|fur[ ]*suit[s]?|y[ ]*i[ ]*f[ ]*f[a-z]*|vore|pet[ ]*play|foot[ ]*fetish
       |dead[ ]*a[ ]*s[ ]*s|on[ ]*god|o[ ]*n[ ]*g|o[ ]*m[ ]*m|on[ ]*my[ ]*(mom|mama|momma|mother)
       |r[i]+z+|gy[a]+t+|skibidi|no[ ]*cap|finna|bussin[g]?|l[ ]*m[ ]*f?[ ]*a[ ]*o
       |w[ ]*t[ ]*f|s[ ]*t[ ]*f[ ]*u|g[ ]*t[ ]*f[ ]*o|f[ ]*f[ ]*s|f[ ]*m[ ]*l|f[ ]*u
       |(duck|d[ ]*u[ ]*c[ ]*k|fork|frick|fudge|truck|freak)[ ]*(off|you|u|yourself|urself))\M
    $language$ or plain ~ $masked$\m[fs][*]{2,}([a-z]+)?($|[^[:alnum:]])$masked$
    or plain ~ $masked$\m(f[*_]+[ckq][*_]*[kq]?[a-z]*|s[h]?[*_]+t[a-z]*)\M$masked$ then
    return 'blocked';
  end if;

  if plain ~ $drugs$\m(marijuana|marihuana|cannabis|ganja|mota|bongs?|dab[ ]+rigs?|cocaine|heroin|methamphetamine|fentanyl|psilocybin|lsd|mdma|thc)\M$drugs$ then
    return 'blocked';
  end if;

  -- Only an exact approved prompt can bypass this check. Other filters still apply.
  if not p_exact_prompt and plain ~ '([[:alpha:]][[:alnum:]_]*[0-9]|[0-9][[:alnum:]_]*[[:alpha:]])' then
    return 'contact';
  end if;

  return null;
end;
$$;

create or replace function safari_private.guess_express_filter(p_text text)
returns text language sql immutable set search_path = '' as $$
  select safari_private.guess_express_filter(p_text, false);
$$;
revoke all on function safari_private.guess_express_filter(text,boolean),
  safari_private.guess_express_filter(text) from public, anon, authenticated, service_role;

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
  prompt_definition text;
  round_length interval;
  guess text;
  guess_message text;
  approved_guess text;
  shared_guess text;
  visible_guess text;
  palette text;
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
  elsif p_action in ('join','state','start','rematch','ink','guess','leave','definition') then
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

  -- The stored turn number keeps a delayed drawing or guess out of the next turn.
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
        ink_seq = 0, guess_seq = 0, guess_word = null, guess_at = null, last_guess_attempt_at = null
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
        if p_args->>'brush' = 'wipe' then
          mark := jsonb_build_object('stroke', stroke_id, 'brush', 'wipe');
        elsif p_args->>'brush' = 'undo' and exists (
          select from safari_private.guess_express_ink i
          where i.room = room_code and i.mark->>'stroke' = stroke_id::text and i.mark->>'brush' <> 'undo'
        ) then
          mark := jsonb_build_object('stroke', stroke_id, 'brush', 'undo');
        else
          palette := p_args->>'brush';
          points := p_args->'points';
          if palette is null or palette not in ('ink','cherry','amber','fern','ocean','violet','neon')
              or (palette = 'neon' and not neon) or coalesce(p_args->>'size', '') not in ('4','9','17')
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
          mark := jsonb_build_object('stroke', stroke_id, 'brush', palette, 'size', (p_args->>'size')::integer, 'points', points);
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

        update safari_private.guess_express_rooms set
          last_guess_attempt_at = stamp,
          guess_seq = guess_seq + case when shared_guess is not null then 1 else 0 end,
          guess_at = case when shared_guess is not null then stamp else guess_at end,
          guess_word = coalesce(shared_guess, guess_word), solved = (result = 'correct'),
          host_score = host_score + case when result = 'correct' and actor = host then 1 else 0 end,
          partner_score = partner_score + case when result = 'correct' and actor = partner then 1 else 0 end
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

  return jsonb_build_object(
    'phase', phase, 'code', room.code, 'round', room.round, 'host', actor = room.host,
    'drawing', actor = drawer, 'difficulty', room.difficulty, 'vocabulary_only', vocabulary_only,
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

-- The lobby actions share the same eligibility check as gameplay.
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

  tier := safari_private.guess_express_player_tier(actor);
  if tier is null then
    return jsonb_build_object('error', 'Online play requires an eligible signed-in Color Safari account.');
  end if;

  if p_action = 'lobby_list' then
    return (
      select jsonb_build_object('lobbies', coalesce(jsonb_agg(
        jsonb_build_object('id', r.code, 'title', case when tier in ('kinder','explorer') then 'Safari artist'
            else safari_private.guess_express_lobby_title(r.host) end,
          'yours', r.host = actor, 'difficulty', r.difficulty)
        order by r.created_at, r.code), '[]'))
      from safari_private.guess_express_rooms r
      where r.lobby_mode = 'open' and r.partner is null and not r.closed
        and r.expires_at > stamp and r.lobby_seen_at > stamp - interval '45 seconds'
        and safari_private.guess_express_player_tier(r.host) is not null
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
      select r.* into room from safari_private.guess_express_rooms r
        where r.host <> actor and r.host is distinct from previous_host
          and r.lobby_mode = 'open' and r.partner is null and not r.closed
          and r.expires_at > stamp and r.lobby_seen_at > stamp - interval '45 seconds'
          and safari_private.guess_express_player_tier(r.host) is not null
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
    -- Claim the second seat while this transaction still holds the lobby lock.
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
      'lobby_title', case when tier in ('kinder','explorer') then 'Safari artist'
        else safari_private.guess_express_lobby_title(room.host) end,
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
