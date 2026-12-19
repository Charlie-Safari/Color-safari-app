begin;

-- Match accents, punctuation, spacing and articles without changing the text shown to players.
create function safari_private.guess_express_guess_key(p_text text)
returns text language sql immutable strict set search_path = '' as $$
  select replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(lower(normalize(p_text, NFKD)), U&'[\0300-\036F]', '', 'g'),
        '[^a-z0-9]+', ' ', 'g'),
      $article$\m(a|an|the)\M$article$, '', 'g'),
    ' ', '');
$$;
revoke all on function safari_private.guess_express_guess_key(text) from public, anon, authenticated, service_role;

create table safari_private.guess_express_prompts (
  word text primary key check (char_length(word) between 1 and 60),
  difficulty text not null default 'easy' check (difficulty in ('easy','medium','hard','advanced','ultimate')),
  definition text check (char_length(definition) between 1 and 180),
  check (difficulty <> 'hard' or definition is not null)
);
create unique index guess_express_prompt_guess_key on safari_private.guess_express_prompts
  (safari_private.guess_express_guess_key(word));
create index guess_express_prompts_difficulty on safari_private.guess_express_prompts(difficulty);
alter table safari_private.guess_express_prompts enable row level security;
revoke all on safari_private.guess_express_prompts from public, anon, authenticated, service_role;

insert into safari_private.guess_express_prompts (word, definition) values
  ('apple', 'A round, crisp fruit that grows on a tree and often has red or green skin.'),
  ('balloon', 'A stretchy bag that expands when filled with air or another gas.'),
  ('banana', 'A long, curved fruit with a peel that usually turns yellow when ripe.'),
  ('baseball', 'A hard ball with curved stitching, or the game played by hitting it and running between bases.'),
  ('basket', 'An open container, often woven, used for carrying or storing things.'),
  ('bat', 'A flying mammal with thin wings, or a club used to hit a ball in a game.'),
  ('bear', 'A large, sturdy mammal with thick fur, rounded ears, and strong paws.'),
  ('beach', 'A stretch of sand or pebbles along the edge of a body of water.'),
  ('bee', 'A flying insect that gathers pollen and nectar. Some kinds make honey.'),
  ('bicycle', 'A vehicle with two wheels, a seat, and pedals that the rider pushes.'),
  ('bird', 'An animal with feathers, a beak, and wings.'),
  ('boat', 'A vessel that floats and carries people or things across water.'),
  ('book', 'A group of printed or written pages bound together inside a cover.'),
  ('bridge', 'A structure that carries a road, path, or railway across a gap or water.'),
  ('broom', 'A cleaning tool with a long handle and stiff bristles for sweeping floors.'),
  ('bus', 'A large road vehicle with seats for many passengers.'),
  ('butterfly', 'A flying insect with broad wings that begins life as a caterpillar.'),
  ('cactus', 'A plant that stores water. Many kinds have thick stems and sharp spines.'),
  ('cake', 'A sweet baked food often decorated with frosting and served in slices.'),
  ('camera', 'A device that takes pictures or records video through a lens.'),
  ('candle', 'A piece of wax with a wick that burns to give light.'),
  ('car', 'A road vehicle that usually has four wheels and carries a small number of people.'),
  ('castle', 'A large, fortified building that often has thick walls, towers, or a moat.'),
  ('cat', 'A small furry animal with whiskers, pointed ears, and retractable claws.'),
  ('chain', 'A series of connected links, often made of metal.'),
  ('chair', 'A seat for one person, usually with a back and legs.'),
  ('cherry', 'A small, round fruit with a pit inside and often a long stem.'),
  ('clock', 'A device that shows the time, often with hands moving around a face.'),
  ('cloud', 'A visible mass of tiny drops of water or ice crystals in the sky.'),
  ('cookie', 'A small, usually sweet baked treat that can be soft or crisp.'),
  ('crab', 'A crustacean with a broad shell, two claws, and legs often used to walk sideways.'),
  ('crown', 'A decorated headpiece worn by a ruler or as a sign of an award.'),
  ('cup', 'A small open container used for drinking.'),
  ('dinosaur', 'A prehistoric reptile, such as a long-necked sauropod or a horned triceratops.'),
  ('dog', 'A domesticated animal that often barks and has a tail that may wag.'),
  ('dolphin', 'A marine mammal with flippers and a curved fin on its back.'),
  ('donut', 'A sweet treat made from fried dough, often shaped like a ring.'),
  ('door', 'A panel that opens and closes to let people enter or leave.'),
  ('dragon', 'An imaginary creature often shown with scales, claws, and wings.'),
  ('drum', 'A percussion instrument played by striking a stretched surface.'),
  ('duck', 'A water bird with a broad bill and webbed feet.'),
  ('elephant', 'A very large land mammal with a long trunk and large ears.'),
  ('envelope', 'A flat paper container with a flap, used for sending letters.'),
  ('eye', 'The body part that lets a person or animal see.'),
  ('fan', 'A device that moves air, often with spinning blades or a folding paper surface.'),
  ('feather', 'A light, branched structure that grows from a bird''s skin.'),
  ('fish', 'An animal that lives in water and usually has fins and breathes through gills.'),
  ('flag', 'A piece of cloth with colors or a design used as a symbol or signal.'),
  ('flower', 'The part of a plant that helps it make seeds and often has colorful petals.'),
  ('frog', 'An amphibian with strong back legs for jumping and smooth, moist skin.'),
  ('giraffe', 'A tall animal with a long neck, long legs, and a spotted coat.'),
  ('glasses', 'Two lenses held in a frame worn in front of the eyes to help someone see.'),
  ('guitar', 'A string instrument with a long neck, played by plucking or strumming.'),
  ('hammer', 'A tool with a heavy head and handle, often used to drive nails.'),
  ('hat', 'A covering worn on the head, often with a brim or a raised top.'),
  ('heart', 'The organ that pumps blood, also represented by a familiar rounded symbol with a pointed bottom.'),
  ('helicopter', 'An aircraft that lifts and moves using large spinning blades overhead.'),
  ('horse', 'A large, hoofed animal with a mane and tail that people sometimes ride.'),
  ('house', 'A building where people live.'),
  ('ice cream', 'A sweet frozen dessert often served in a scoop, cone, or bowl.'),
  ('jellyfish', 'A soft sea animal with a bell-shaped body and often trailing tentacles.'),
  ('key', 'A shaped object that fits into a lock to open or close it.'),
  ('kite', 'A light frame covered with paper or fabric that flies on a string.'),
  ('lamp', 'A fixture that gives light, often with a stand and a shade.'),
  ('leaf', 'A usually flat part of a plant that grows from a stem or branch.'),
  ('lemon', 'A yellow citrus fruit with a sour taste.'),
  ('lightning', 'A sudden flash of electricity in the sky during a storm.'),
  ('lion', 'A large wild cat. Adult males often have a thick mane.'),
  ('lizard', 'A reptile that usually has four legs, scales, and a long tail.'),
  ('lock', 'A device that keeps something closed until it is opened with a key, code, or similar method.'),
  ('mermaid', 'An imaginary being with a human upper body and a fish tail.'),
  ('microphone', 'A device that picks up a voice or other sound so it can be amplified or recorded.'),
  ('monkey', 'A primate that often climbs trees. Many kinds have a long tail.'),
  ('moon', 'The natural satellite that circles Earth and can appear bright in the night sky.'),
  ('mountain', 'A large natural rise of land, usually with steep sides and a high summit.'),
  ('mushroom', 'The visible part of some fungi, often shaped like a cap on a stalk.'),
  ('octopus', 'A soft-bodied sea animal with eight arms, often lined with suckers.'),
  ('orange', 'A round citrus fruit with a thick peel and juicy segments.'),
  ('owl', 'A bird of prey with large forward-facing eyes. Many owls hunt at night.'),
  ('paintbrush', 'A handle with bristles at one end for applying paint.'),
  ('palm tree', 'A tree with a cluster of long leaves at the top of its trunk.'),
  ('panda', 'A black-and-white bear that mainly eats bamboo.'),
  ('parrot', 'A bird with a curved beak. Many parrots are colorful and can imitate sounds.'),
  ('pencil', 'A pointed writing or drawing tool that usually has a graphite core.'),
  ('penguin', 'A flightless bird that swims with flipper-like wings.'),
  ('piano', 'A musical instrument played by pressing keys arranged in black and white rows.'),
  ('pig', 'A hoofed animal with a broad snout and often a curly tail.'),
  ('pineapple', 'A tropical fruit with rough patterned skin and a crown of stiff leaves.'),
  ('pizza', 'A flat baked crust topped with ingredients such as sauce and cheese.'),
  ('plane', 'An aircraft with fixed wings that moves through the air using an engine.'),
  ('popsicle', 'A sweet frozen treat served on a stick.'),
  ('pumpkin', 'A large round squash, often orange, with a thick rind and sturdy stem.'),
  ('rabbit', 'A small mammal with long ears, a short tail, and strong back legs.'),
  ('rainbow', 'An arc of colors that appears when sunlight passes through water droplets.'),
  ('robot', 'A machine that can perform actions automatically or under a person''s control.'),
  ('rocket', 'A vehicle or device propelled by pushing hot gas out one end.'),
  ('sandcastle', 'A castle or other structure shaped from damp sand.'),
  ('scissors', 'Two sharp blades joined at a pivot and operated with finger loops for cutting.'),
  ('shark', 'A fish with a skeleton made of cartilage, usually with a prominent fin and rows of teeth.'),
  ('sheep', 'A hoofed animal traditionally kept for its thick, woolly coat.'),
  ('shell', 'A hard outer covering that protects an animal, such as a clam or snail.'),
  ('skateboard', 'A flat board with four small wheels, ridden while standing.'),
  ('skunk', 'A mammal that can squirt a strong-smelling spray. Many skunks have black-and-white fur.'),
  ('snail', 'A slow-moving animal with a soft body and often a coiled shell.'),
  ('snake', 'A long reptile with scales and no legs.'),
  ('snowman', 'A figure built from snow, often made of stacked snowballs with a face.'),
  ('soccer ball', 'A round ball designed to be kicked in the game of soccer.'),
  ('sock', 'A piece of clothing that covers the foot and sometimes part of the leg.'),
  ('spider', 'An animal with eight legs. Many spiders spin webs from silk.'),
  ('spoon', 'A utensil with a handle and a small bowl-shaped end for scooping.'),
  ('star', 'A glowing ball of hot gas in space, often drawn as a shape with pointed tips.'),
  ('strawberry', 'A sweet, usually red fruit with tiny seedlike dots on the surface.'),
  ('submarine', 'A vessel designed to travel underwater.'),
  ('sun', 'The star at the center of our solar system that gives Earth light and warmth.'),
  ('sunglasses', 'Glasses with dark or tinted lenses for shielding the eyes from bright sunlight.'),
  ('taco', 'A tortilla folded around a filling.'),
  ('teddy bear', 'A soft stuffed toy shaped like a bear.'),
  ('telephone', 'A device for talking to someone at a distance.'),
  ('tent', 'A portable shelter made of fabric held up by poles or ropes.'),
  ('tiger', 'A large wild cat with dark stripes on its fur.'),
  ('toothbrush', 'A small brush with a handle for cleaning teeth.'),
  ('train', 'A group of connected rail vehicles that travels along tracks.'),
  ('treasure chest', 'A sturdy box that holds valuable things, often shown with a hinged lid.'),
  ('tree', 'A tall plant with a woody trunk and branches.'),
  ('turtle', 'A reptile with a hard shell that protects much of its body.'),
  ('umbrella', 'A folding cover held on a handle to shield someone from rain or sun.'),
  ('unicorn', 'An imaginary horse-like animal with one horn on its forehead.'),
  ('volcano', 'An opening in Earth''s surface where molten rock, gas, or ash can escape.'),
  ('watermelon', 'A large fruit with a green rind and juicy flesh that is often red.'),
  ('whale', 'A large marine mammal that breathes air through a blowhole.'),
  ('window', 'An opening in a building or vehicle that lets in light and allows people to see through.'),
  ('zebra', 'An African animal related to horses, known for its black-and-white stripes.');

-- Return a decision only. Unpublished guesses never enter the room's chat state.
create function safari_private.guess_express_filter(p_text text)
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

  return null;
end;
$$;

revoke all on function safari_private.guess_express_filter(text) from public, anon, authenticated, service_role;

create or replace function safari_private.safari_guess_express(p_action text, p_args jsonb default '{}')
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
  match_complete boolean;
  new_prompt text;
  prompt_definition text;
  round_length interval;
  guess text;
  guess_message text;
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
        ink_seq = 0, guess_seq = 0, guess_word = null, guess_at = null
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
        result := safari_private.guess_express_filter(guess_message);
      end if;
      if result is null and room.guess_at > stamp - interval '700 milliseconds' then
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
        update safari_private.guess_express_rooms set guess_seq = guess_seq + 1, guess_at = stamp,
          guess_word = guess_message, solved = (result = 'correct'),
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
  return jsonb_build_object(
    'phase', phase, 'code', room.code, 'round', room.round, 'host', actor = room.host,
    'drawing', actor = drawer, 'difficulty', room.difficulty,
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

revoke all on function safari_private.safari_guess_express(text,jsonb) from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
commit;
