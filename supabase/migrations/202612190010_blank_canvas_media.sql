begin;

-- Preserve existing raster and region-based drafts. Only Blank Canvas can assign a surface.
create or replace function safari_private.drawing_ok(drawing jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare fill jsonb;
begin
  if jsonb_typeof(drawing) is distinct from 'object' or
     drawing - 'ink' - 'fills' - 'medium' <> '{}'::jsonb or
     (drawing ? 'medium' and not coalesce(drawing->>'medium' in ('cream','jet-black','cotton-canvas'), false)) or
     not safari_private.image_ok(drawing->>'ink', 8388608, true) then return false; end if;
  if jsonb_typeof(drawing->'fills') = 'string' then
    return safari_private.image_ok(drawing->>'fills', 8388608, true);
  end if;
  if jsonb_typeof(drawing->'fills') is distinct from 'array' then return false; end if;
  if jsonb_array_length(drawing->'fills') > 8192 or octet_length((drawing->'fills')::text) > 1048576 then return false; end if;
  for fill in select value from jsonb_array_elements(drawing->'fills') loop
    if jsonb_typeof(fill) is distinct from 'array' then return false; end if;
    if jsonb_array_length(fill) <> 2 or jsonb_typeof(fill->1) is distinct from 'object'
      or not coalesce((fill->>0) ~ '^[0-9]{1,7}$' and (fill->1->>'color') ~ '^#[[:xdigit:]]{6}$'
        and (fill->1->>'brush') in ('pen','pencil','paint','crayon','watercolor'),false)
      then return false; end if;
  end loop;
  return true;
end;
$$;

alter table public.safari_artworks add constraint safari_artworks_canvas_medium
  check (not (drawing ? 'medium') or book_id = 'blank-canvas');

commit;
