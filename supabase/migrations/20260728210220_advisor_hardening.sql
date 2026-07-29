-- The exclusion constraint on staff_time_off already owns an equivalent GiST
-- index, so the explicit lookup index only adds write and storage overhead.
drop index if exists public.staff_time_off_lookup_idx;

-- Keep extension-owned objects out of the application schema. The extension
-- remains available to the exclusion constraints through fully resolved OIDs.
alter extension btree_gist set schema extensions;
