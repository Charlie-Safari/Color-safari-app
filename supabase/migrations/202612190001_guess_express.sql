begin;

create table safari_private.guess_express_rooms (
  code text primary key default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  host uuid not null references auth.users(id) on delete cascade,
  partner uuid references auth.users(id) on delete cascade check (partner <> host),
  created_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null default statement_timestamp() + interval '30 minutes',
  closed boolean not null default false,
  round integer not null default 0,
  prompt text,
  used_prompts text[] not null default '{}',
  deadline timestamptz,
  solved boolean not null default false,
  host_score integer not null default 0,
  partner_score integer not null default 0,
  ink_seq integer not null default 0,
  guess_seq integer not null default 0,
  guess_word text,
  guess_at timestamptz
);
create index guess_express_expiration on safari_private.guess_express_rooms(expires_at);
create index guess_express_host on safari_private.guess_express_rooms(host, created_at);

create table safari_private.guess_express_ink (
  room text not null references safari_private.guess_express_rooms(code) on delete cascade,
  round integer not null,
  seq integer not null,
  batch uuid not null,
  mark jsonb not null,
  primary key (room, seq),
  unique (room, batch)
);

alter table safari_private.guess_express_rooms enable row level security;
alter table safari_private.guess_express_ink enable row level security;
revoke all on safari_private.guess_express_rooms, safari_private.guess_express_ink
  from public, anon, authenticated, service_role;

create function public.safari_guess_express(p_action text, p_args jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tier text;
  host_tier text;
  room safari_private.guess_express_rooms;
  room_code text := upper(trim(coalesce(p_args->>'code', '')));
  stamp timestamptz := clock_timestamp();
  drawer uuid;
  neon boolean;
  active boolean;
  new_prompt text;
  guess text;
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
  words constant text[] := array[
    'apple','balloon','banana','baseball','basket','bat','bear','beach','bee','bicycle','bird','boat',
    'book','bridge','broom','bus','butterfly','cactus','cake','camera','candle','car','castle','cat',
    'chain','chair','cherry','clock','cloud','cookie','crab','crown','cup','dinosaur','dog','dolphin',
    'donut','door','dragon','drum','duck','elephant','envelope','eye','fan','feather','fish','flag',
    'flower','frog','giraffe','glasses','guitar','hammer','hat','heart','helicopter','horse','house',
    'ice cream','jellyfish','key','kite','lamp','leaf','lemon','lightning','lion','lizard','lock',
    'mermaid','microphone','monkey','moon','mountain','mushroom','octopus','orange','owl','paintbrush',
    'palm tree','panda','parrot','pencil','penguin','piano','pig','pineapple','pizza','plane','popsicle',
    'pumpkin','rabbit','rainbow','robot','rocket','sandcastle','scissors','shark','sheep','shell',
    'skateboard','skunk','snail','snake','snowman','soccer ball','sock','spider','spoon','star',
    'strawberry','submarine','sun','sunglasses','taco','teddy bear','telephone','tent','tiger',
    'toothbrush','train','treasure chest','tree','turtle','umbrella','unicorn','volcano','watermelon',
    'whale','window','zebra'
  ];
begin
  if pg_column_size(p_args) > 8000 then return jsonb_build_object('error', 'Too much data.'); end if;
  -- Only verified account tiers can play online. Keep the teen and adult pools private.
  select raw_app_meta_data->>'signup_age_tier' into tier
    from auth.users where id = actor and is_anonymous is not true;
  if tier is null or tier not in ('adventurer','seeker','guide') then
    return jsonb_build_object('error', 'Online play requires a signed-in Color Safari account aged 13 or older.');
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
  elsif p_action in ('join','state','start','ink','guess','leave') then
    if room_code !~ '^[0-9A-F]{12}$' then
      return jsonb_build_object('error', 'Enter the 12-character room code.');
    end if;
    if p_action = 'state' then
      select * into room from safari_private.guess_express_rooms where code = room_code;
    else
      select * into room from safari_private.guess_express_rooms where code = room_code for update;
    end if;
    stamp := clock_timestamp();
    if room.code is null or room.expires_at <= stamp then
      return jsonb_build_object('error', 'That room is unavailable. Check the code or start a new room.', 'gone', true);
    end if;

    if p_action = 'join' and actor is distinct from room.host and actor is distinct from room.partner then
      select raw_app_meta_data->>'signup_age_tier' into host_tier from auth.users where id = room.host;
      if room.closed or room.partner is not null or host_tier is null
          or (host_tier = 'adventurer') <> (tier = 'adventurer') then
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
  if p_action = 'leave' then
    update safari_private.guess_express_rooms set closed = true, prompt = null,
      used_prompts = '{}', guess_word = null
      where code = room.code;
    delete from safari_private.guess_express_ink i where i.room = room_code;
    return jsonb_build_object('phase', 'closed', 'code', room.code);
  end if;

  drawer := case when room.round % 2 = 1 then room.host else room.partner end;
  active := room.deadline is not null and room.deadline > stamp and not room.solved;

  -- The round number keeps a delayed drawing or guess out of the next round.
  if room.partner is not null and p_args->>'round' = room.round::text then
    if p_action = 'start' and not active and actor = (case when room.round % 2 = 0 then room.host else room.partner end) then
      if cardinality(room.used_prompts) >= cardinality(words) then room.used_prompts := '{}'; end if;
      select word into new_prompt from unnest(words) as word
        where word <> all(room.used_prompts) and word is distinct from room.prompt
        order by random() limit 1;
      delete from safari_private.guess_express_ink i where i.room = room_code;
      update safari_private.guess_express_rooms set round = room.round + 1, prompt = new_prompt,
        used_prompts = array_append(room.used_prompts, new_prompt), deadline = stamp + interval '45 seconds',
        expires_at = stamp + interval '30 minutes', solved = false,
        host_score = case when room.round % 6 = 0 then 0 else room.host_score end,
        partner_score = case when room.round % 6 = 0 then 0 else room.partner_score end,
        ink_seq = 0, guess_seq = 0, guess_word = null, guess_at = null
        where code = room.code returning * into room;
      drawer := actor;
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
        if room.ink_seq >= 400 then
          return jsonb_build_object('error', 'The drawing board is full for this round.');
        end if;
        if p_args->>'brush' = 'undo' and exists (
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
      if room.guess_at > stamp - interval '700 milliseconds' then
        result := 'wait';
      else
        guess := regexp_replace(lower(trim(left(p_args->>'word', 60))), '[[:space:]-]+', ' ', 'g');
        guess := case guess
          when 'bike' then 'bicycle' when 'airplane' then 'plane' when 'aeroplane' then 'plane'
          when 'bunny' then 'rabbit' when 'doughnut' then 'donut' when 'cupcake' then 'cake'
          when 'phone' then 'telephone' when 'motorcar' then 'car' when 'football' then 'soccer ball'
          when 'paint brush' then 'paintbrush' when 'water melon' then 'watermelon'
          when 'sea shell' then 'shell' else guess end;
        if replace(guess, ' ', '') = replace(room.prompt, ' ', '') then guess := room.prompt; end if;
        result := case when guess = room.prompt then 'correct' else 'miss' end;
        update safari_private.guess_express_rooms set guess_seq = guess_seq + 1, guess_at = stamp,
          guess_word = case when guess = any(words) then guess end, solved = (result = 'correct'),
          host_score = host_score + case when result = 'correct' and actor = host then 1 else 0 end,
          partner_score = partner_score + case when result = 'correct' and actor = partner then 1 else 0 end
          where code = room.code returning * into room;
        active := not room.solved;
      end if;
    end if;
  end if;

  phase := case when room.partner is null then 'waiting' when room.round = 0 then 'ready'
                when active then 'drawing' when room.solved then 'solved' else 'timeout' end;
  since := case when p_args->>'round' = room.round::text and (p_args->>'since') ~ '^[0-9]{1,3}$'
    then (p_args->>'since')::integer else 0 end;
  select coalesce(jsonb_agg(i.mark || jsonb_build_object('seq', i.seq, 'batch', i.batch) order by i.seq), '[]')
    into ink from safari_private.guess_express_ink i where i.room = room.code and i.round = room.round and i.seq > since and i.seq <= room.ink_seq;
  return jsonb_build_object(
    'phase', phase, 'code', room.code, 'round', room.round, 'host', actor = room.host,
    'drawing', actor = drawer,
    'match_over', not active and room.round > 0 and room.round % 6 = 0,
    'next_drawer', actor = case when room.round % 2 = 0 then room.host else room.partner end,
    'prompt', case when actor = drawer or phase in ('solved','timeout') then room.prompt end,
    'remaining_ms', case when active then floor(extract(epoch from (room.deadline - stamp)) * 1000) else 0 end,
    'your_score', case when actor = room.host then room.host_score else room.partner_score end,
    'their_score', case when actor = room.host then room.partner_score else room.host_score end,
    'guess', case when stamp - room.guess_at < interval '3 seconds'
      then jsonb_build_object('seq', room.guess_seq, 'word', room.guess_word, 'correct', room.solved) end,
    'result', result, 'neon', neon, 'ink', ink
  );
end;
$$;

revoke all on function public.safari_guess_express(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.safari_guess_express(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
