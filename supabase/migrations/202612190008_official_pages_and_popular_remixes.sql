begin;

create table safari_private.official_book_catalog (
  page_key text primary key check (page_key ~ '^[a-z0-9-]+:[a-z0-9-]+$'),
  paid boolean not null
);
insert into safari_private.official_book_catalog(page_key,paid) values
  ('jungle-safari:jungle-hide-and-seek',false),
  ('jungle-safari:toucan-by-the-stream',false);

create table safari_private.official_book_unlocks (
  owner_id uuid not null references auth.users(id) on delete cascade,
  page_key text not null references safari_private.official_book_catalog(page_key),
  ends_at timestamptz not null,
  unlocked_at timestamptz not null,
  primary key (owner_id,page_key)
);
alter table safari_private.official_book_catalog enable row level security;
alter table safari_private.official_book_unlocks enable row level security;
revoke all on safari_private.official_book_catalog,safari_private.official_book_unlocks
  from public,anon,authenticated,service_role;

create function public.safari_official_book_access(p_owner uuid,p_key text,p_action text)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  wallet safari_private.exchange_accounts;
  paid_page boolean;
  until_at timestamptz;
  stamp timestamptz := statement_timestamp();
  state text;
begin
  perform safari_private.check_owner(p_owner);
  if not exists(select from auth.users where id=p_owner and is_anonymous is not true) then
    raise exception 'A registered account is required.' using errcode='42501';
  end if;
  if p_action is null or p_action not in ('status','rent','own') then
    raise exception 'Invalid page action.' using errcode='22023';
  end if;
  select paid into paid_page from safari_private.official_book_catalog where page_key=p_key;
  if not found then return jsonb_build_object('access','unavailable'); end if;
  if not paid_page then return jsonb_build_object('access','owned'); end if;

  if p_action <> 'status' then
    wallet := safari_private.purchase_wallet(p_owner);
    stamp := clock_timestamp();
  end if;

  select ends_at into until_at from safari_private.official_book_unlocks where owner_id=p_owner and page_key=p_key;
  if until_at = 'infinity'::timestamptz then state := 'owned';
  elsif until_at > stamp then state := 'rented';
  else state := 'locked';
  end if;
  if state <> 'locked' or p_action = 'status' then
    return jsonb_build_object('access',state,'ends_at',until_at);
  end if;
  if (p_action = 'rent' and wallet.balance_quarters < 4) or (p_action = 'own' and wallet.royal_coins < 1) then
    return jsonb_build_object('access','locked','insufficient',true);
  end if;

  if p_action = 'rent' then
    insert into safari_private.token_ledger(event_key,owner_id,delta_quarters)
      values ('book-page:' || gen_random_uuid(),p_owner,-4);
    until_at := stamp + interval '1 month';
    state := 'rented';
  else
    update safari_private.exchange_accounts set royal_coins=royal_coins-1 where owner_id=p_owner;
    until_at := 'infinity'::timestamptz;
    state := 'owned';
  end if;
  insert into safari_private.official_book_unlocks(owner_id,page_key,ends_at,unlocked_at)
    values(p_owner,p_key,until_at,stamp)
    on conflict(owner_id,page_key) do update set ends_at=excluded.ends_at, unlocked_at=excluded.unlocked_at;
  return jsonb_build_object('access',state,'ends_at',until_at);
end;
$$;
revoke all on function public.safari_official_book_access(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.safari_official_book_access(uuid,text,text) to authenticated;

create function public.safari_unlocked_book_pages(p_owner uuid)
returns table(page_key text,ends_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
  perform safari_private.check_owner(p_owner);
  return query select a.page_key,a.ends_at from safari_private.official_book_unlocks a
    where a.owner_id=p_owner and a.ends_at>statement_timestamp()
    order by a.unlocked_at desc,a.page_key;
end;
$$;
revoke all on function public.safari_unlocked_book_pages(uuid) from public,anon,authenticated,service_role;
grant execute on function public.safari_unlocked_book_pages(uuid) to authenticated;

create table safari_private.popular_color_posts (
  author_id uuid not null,
  post_id uuid not null,
  qualified_at timestamptz not null default statement_timestamp(),
  primary key (author_id,post_id),
  foreign key (author_id,post_id) references public.safari_artworks(owner_id,id) on delete cascade
);
alter table safari_private.popular_color_posts enable row level security;
revoke all on safari_private.popular_color_posts from public,anon,authenticated,service_role;

-- Preserve already offered templates and recognize posts that earned ten distinct
-- reactions before this migration. New posts have to earn their own qualification.
insert into safari_private.popular_color_posts(author_id,post_id)
select a.owner_id,a.id
from public.safari_artworks a
where a.kind='post' and a.post_removed_at is null and a.book_id like 'uploaded-%'
  and (a.allow_template or 10 <= (
    select count(*) from (
      select 1 from safari_private.reactions r where r.author_id=a.owner_id and r.post_id=a.id
        and r.owner_id<>a.owner_id limit 10
    ) reactions
  ));

create function safari_private.qualify_color_post() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.owner_id <> new.author_id
    and not exists(select from safari_private.popular_color_posts where author_id=new.author_id and post_id=new.post_id)
    and exists(select from public.safari_artworks where owner_id=new.author_id and id=new.post_id
      and kind='post' and post_removed_at is null and book_id like 'uploaded-%')
    and 10 <= (select count(*) from (
      select 1 from safari_private.reactions r where r.author_id=new.author_id and r.post_id=new.post_id
        and r.owner_id<>new.author_id limit 10
    ) reactions) then
    insert into safari_private.popular_color_posts(author_id,post_id) values(new.author_id,new.post_id) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger mark_popular_color_post after insert on safari_private.reactions
for each row execute function safari_private.qualify_color_post();
revoke all on function safari_private.qualify_color_post() from public,anon,authenticated,service_role;

create or replace function public.safari_shared_template(p_author uuid,p_post uuid)
returns table(image text,width integer,height integer)
language sql stable security definer set search_path = '' as $$
  select s.image,s.width,s.height from safari_private.color_this_sources s
  join safari_private.popular_color_posts p on (p.author_id,p.post_id)=(s.owner_id,s.post_id)
  where s.owner_id=p_author and s.post_id=p_post and s.allow_template
    and exists(select from auth.users where id=auth.uid() and is_anonymous is not true);
$$;

create or replace function public.safari_save_color_this(p_owner uuid,p_author uuid,p_post uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare copy_id uuid;
begin
  perform safari_private.check_owner(p_owner);
  insert into public.safari_uploaded_pages as copy
    (owner_id,id,image,width,height,color_this_author,color_this_post,color_this_title,color_this_saved_at,colorable_template)
  select p_owner,gen_random_uuid(),s.image,s.width,s.height,s.original_owner_id,s.grant_post,s.title,statement_timestamp(),false
  from safari_private.color_this_sources s
  join safari_private.popular_color_posts popular on (popular.author_id,popular.post_id)=(s.owner_id,s.post_id)
  where s.owner_id=p_author and s.post_id=p_post and s.allow_template and p_owner <> s.original_owner_id
    and exists(select from auth.users where id=p_owner and is_anonymous is not true)
  on conflict(owner_id,color_this_author,color_this_post) where color_this_post is not null
  do update set color_this_saved_at=coalesce(copy.color_this_saved_at,excluded.color_this_saved_at)
  returning id into copy_id;
  if not found then raise exception 'This page is unavailable to color.' using errcode='P0002'; end if;
  return copy_id;
end;
$$;

drop function public.safari_home_post(uuid,uuid);
create function public.safari_home_post(p_author uuid,p_post uuid)
returns table(art text,caption text,tags text[],allow_template boolean,template_eligible boolean,original_title text,
  original_owner_id uuid,original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text,
  original_author_subscriber boolean,color_this_ready boolean)
language sql stable security definer set search_path='' as $$
  select p.art,p.caption,p.tags,c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,
    c.original_author_name,c.is_remix,case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color,
    c.original_author_subscriber,popular.post_id is not null
  from safari_private.home_posts p join safari_private.published_page_credits c using(owner_id,id)
  left join safari_private.popular_color_posts popular on (popular.author_id,popular.post_id)=(p.owner_id,p.id)
  where p.owner_id=p_author and p.id=p_post;
$$;
drop function public.safari_home_feed(uuid,bigint,uuid,uuid,integer);
create function public.safari_home_feed(p_author uuid default null,p_before_updated bigint default null,
  p_before_owner uuid default null,p_before_id uuid default null,p_limit integer default 12)
returns table(owner_id uuid,id uuid,updated bigint,revision integer,coverage smallint,page integer,book_id text,
  caption text,tags text[],author_name text,author_color text,author_plus boolean,thumbnail text,my_reaction text,
  allow_template boolean,template_eligible boolean,original_title text,original_owner_id uuid,
  original_author_name text,is_remix boolean,own_original_id uuid,original_author_color text,
  author_subscriber boolean,original_author_subscriber boolean,color_this_ready boolean)
language sql stable security definer set search_path='' as $$
  select p.owner_id,p.id,p.updated,p.revision,null::smallint,p.page,p.book_id,p.caption,p.tags,
    p.author_name,p.author_color,p.author_plus,p.thumbnail,r.emotion,
    c.allow_template,c.template_eligible,c.original_title,c.original_owner_id,c.original_author_name,c.is_remix,
    case when c.original_owner_id=auth.uid() then c.original_id end,c.original_author_color,
    p.author_subscriber,c.original_author_subscriber,popular.post_id is not null
  from safari_private.home_posts p join safari_private.published_page_credits c using(owner_id,id)
  left join safari_private.popular_color_posts popular on (popular.author_id,popular.post_id)=(p.owner_id,p.id)
  left join safari_private.reactions r on (r.owner_id,r.author_id,r.post_id)=(auth.uid(),p.owner_id,p.id)
  where (p_author is null or p.owner_id=p_author)
    and (p_before_updated is null or (p.updated,p.owner_id,p.id)<(p_before_updated,p_before_owner,p_before_id))
  order by p.updated desc,p.owner_id desc,p.id desc limit least(greatest(coalesce(p_limit,12),1),40);
$$;

revoke all on function public.safari_home_post(uuid,uuid),
  public.safari_home_feed(uuid,bigint,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.safari_home_post(uuid,uuid),
  public.safari_home_feed(uuid,bigint,uuid,uuid,integer) to authenticated;
notify pgrst,'reload schema';
commit;
