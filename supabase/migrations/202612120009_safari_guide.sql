begin;

-- Existing Seeker accounts recorded only an 18+ choice. Their original tier remains valid.
create or replace function safari_private.feed_allows(p_author uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from auth.users viewer join auth.users artist on artist.id=p_author
    where viewer.id=auth.uid() and viewer.is_anonymous is not true and artist.is_anonymous is not true
      and (viewer.id=artist.id
        or exists(select from safari_private.feed_admins where owner_id in (viewer.id,artist.id))
        or viewer.raw_app_meta_data->>'signup_age_tier' in ('adventurer','seeker')
        or (viewer.raw_app_meta_data->>'signup_age_tier' = 'guide'
          and artist.raw_app_meta_data->>'signup_age_tier' = 'guide')
        or (viewer.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer')
          and artist.raw_app_meta_data->>'signup_age_tier' in ('kinder','explorer')))
  );
$$;

commit;
