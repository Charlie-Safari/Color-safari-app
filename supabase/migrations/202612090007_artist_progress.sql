begin;

-- A portrait belongs to the private editor. The animal field stays separate.
create table safari_private.portraits (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  recipe jsonb not null check (jsonb_typeof(recipe) = 'object' and octet_length(recipe::text) <= 1024)
);
create table safari_private.artist_milestones (
  owner_id uuid not null references auth.users(id) on delete cascade,
  activity text not null check (activity in ('started','post','complete','finished','follow','reaction')),
  subject text not null,
  primary key (owner_id, activity, subject)
);
-- Home still contains only the signed-in artist's own posts.
create table safari_private.reactions (
  owner_id uuid not null,
  post_id uuid not null,
  emotion text not null check (emotion in ('hundred','heart','check','angel','sparkle','look','down','devil')),
  primary key (owner_id, post_id),
  foreign key (owner_id, post_id) references public.safari_artworks(owner_id,id) on delete cascade
);
alter table safari_private.portraits enable row level security;
alter table safari_private.artist_milestones enable row level security;
alter table safari_private.reactions enable row level security;
revoke all on safari_private.portraits, safari_private.artist_milestones, safari_private.reactions
  from public, anon, authenticated, service_role;

create function public.safari_my_avatar()
returns jsonb language sql stable security definer set search_path = '' as $$
  select recipe from safari_private.portraits where owner_id = auth.uid();
$$;
create function public.safari_save_avatar(p_avatar jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  artist uuid := auth.uid();
  keys text[] := array['face','cut','glasses','sticker','skin','shirt','heart','eyes','hair','freckles','blush','liner','lips'];
begin
  perform safari_private.check_owner(artist);
  if jsonb_typeof(p_avatar) is distinct from 'object' or octet_length(p_avatar::text) > 1024
    or not (p_avatar ?& keys) or p_avatar - keys <> '{}'::jsonb
    or (p_avatar->>'face') not in ('boy','girl','neutral')
    or (p_avatar->>'cut') not in ('business','caesar','surf','long','afro','puff','curls','fade','swoop','emo','punk')
    or (p_avatar->>'glasses') not in ('none','sun','art','sport','wayfarer','party')
    or (p_avatar->>'sticker') not in ('none','star','clover','rainbow','heart')
    or exists (select from jsonb_each(p_avatar) as kv where
      case when kv.key in ('freckles','blush','liner','lips') then jsonb_typeof(kv.value) <> 'boolean'
        when kv.key in ('skin','shirt','heart','eyes','hair') then
          not coalesce((p_avatar->>kv.key) ~ '^#[[:xdigit:]]{6}$' or (kv.key = 'eyes' and p_avatar->>kv.key = 'rainbow'),false)
        else jsonb_typeof(kv.value) <> 'string' end)
    then raise exception 'Invalid avatar choices.'; end if;
  insert into safari_private.portraits values (artist,p_avatar)
    on conflict (owner_id) do update set recipe = excluded.recipe;
end;
$$;

create function public.safari_react(p_post uuid,p_reaction text)
returns void language plpgsql security definer set search_path = '' as $$
declare artist uuid := auth.uid();
begin
  if not exists (select from public.safari_artworks where owner_id = artist and id = p_post and kind = 'post')
    then raise exception 'Post unavailable.'; end if;
  if p_reaction is null then
    delete from safari_private.reactions where owner_id = artist and post_id = p_post;
  else
    insert into safari_private.reactions values (artist,p_post,p_reaction)
      on conflict (owner_id,post_id) do update set emotion = excluded.emotion;
    insert into safari_private.artist_milestones values (artist,'reaction',p_post::text) on conflict do nothing;
  end if;
end;
$$;

alter table public.safari_artworks add column coverage smallint check (coverage between 0 and 100);

-- Preserve the existing multi-device revision, retry and conflict-copy handling.
-- The prior RPC returns one result per input in lexicographic ID order.
create function public.safari_save_artworks_v3(p_owner uuid,p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved jsonb;
  item jsonb;
  pos integer := 0;
  pct smallint;
begin
  perform safari_private.check_owner(p_owner);
  saved := public.safari_save_artworks(p_owner,p_items);
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    if jsonb_typeof(item->'coverage') is distinct from 'number'
      or (item->>'coverage') !~ '^(100|[1-9]?[0-9])$' then raise exception 'Invalid coverage.'; end if;
    pct := (item->>'coverage')::smallint;
    update public.safari_artworks set coverage = pct
      where owner_id = p_owner and id = (saved->pos->>'id')::uuid and coverage is distinct from pct;
    pos := pos + 1;
  end loop;
  return saved;
end;
$$;

-- Old clients have no meter. Clear stale percentages on edits from those clients.
create function safari_private.clear_old_coverage()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.coverage := null;
  return new;
end;
$$;
create trigger clear_old_coverage before update of art,drawing on public.safari_artworks
  for each row execute function safari_private.clear_old_coverage();

-- One milestone per source page, shared across saves, retries and reposts.
-- Blank Canvas is one page, regardless of the number of original drawings.
create function safari_private.record_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'safari_collection_follows' then
    insert into safari_private.artist_milestones values (new.owner_id,'follow',new.collection_id)
      on conflict do nothing;
  else
    insert into safari_private.artist_milestones
      select new.owner_id, a.activity, new.book_id || ':' || new.page
      from (values ('started',true),('post',new.kind = 'post'),
        ('complete',new.coverage = 100),('finished',new.finished_at is not null)) as a(activity,earned)
      where a.earned on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger artist_page_activity after insert or update of coverage,finished_at on public.safari_artworks
  for each row execute function safari_private.record_activity();
create trigger artist_follow_activity after insert on public.safari_collection_follows
  for each row execute function safari_private.record_activity();

-- Give existing work credit without guessing a legacy image's coverage.
insert into safari_private.artist_milestones
  select owner_id, a.activity, book_id || ':' || page from public.safari_artworks
  cross join lateral (values ('started',true),('post',kind = 'post'),('finished',finished_at is not null)) a(activity,earned)
  where a.earned on conflict do nothing;
insert into safari_private.artist_milestones
  select owner_id,'follow',collection_id from public.safari_collection_follows on conflict do nothing;

-- Scores are cosmetic. Coverage is measured on device and must not grant currency or entitlements.
-- Only eventual art: debits count as spending. Monthly expiry never qualifies.
create function public.safari_artist_progress()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'started',count(*) filter (where activity='started'),
    'finished',count(*) filter (where activity='finished'),
    'post',count(*) filter (where activity='post'),
    'complete',count(*) filter (where activity='complete'),
    'follow',count(*) filter (where activity='follow'),
    'reaction',count(*) filter (where activity='reaction'),
    'spent_quarters',coalesce((select -sum(delta_quarters) from safari_private.token_ledger
      where owner_id=auth.uid() and event_key like 'art:%' and delta_quarters < 0),0),
    'reactions',coalesce((select jsonb_object_agg(post_id,emotion) from safari_private.reactions
      where owner_id=auth.uid()),'{}'::jsonb)
  ) from safari_private.artist_milestones where owner_id=auth.uid();
$$;
revoke all on function safari_private.clear_old_coverage(), safari_private.record_activity(),
  public.safari_artist_progress(), public.safari_react(uuid,text), public.safari_save_artworks_v3(uuid,jsonb),
  public.safari_my_avatar(), public.safari_save_avatar(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.safari_artist_progress(), public.safari_react(uuid,text),
  public.safari_save_artworks_v3(uuid,jsonb), public.safari_my_avatar(), public.safari_save_avatar(jsonb)
  to authenticated;
notify pgrst, 'reload schema';
commit;
