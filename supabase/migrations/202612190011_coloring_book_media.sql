begin;

-- A medium is optional artwork presentation metadata. drawing_ok still
-- validates the supported surfaces and saved paint layers.
alter table public.safari_artworks drop constraint if exists safari_artworks_canvas_medium;

commit;
