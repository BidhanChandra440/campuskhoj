-- =============================================================================
-- CampusKhoj — 007: storage bucket for listing images
--
-- The bucket is PRIVATE: there are no public URLs. Images are shown through
-- signed URLs created with the caller's own session (anon key + user JWT,
-- never the service-role key). Supabase Storage only signs an object when the
-- caller passes the SELECT policy on storage.objects below, so:
--   * anyone can get signed URLs for images of APPROVED listings
--     (listing_images RLS -> listings RLS -> status = 'approved')
--   * owners can get signed URLs for their own files (any status)
--   * admins can get signed URLs for everything
--   * nobody else can sign images of draft/pending/rejected/archived listings
--
-- Path convention: {owner_id}/{listing_id}/{random file name}
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', false, 5242880,   -- 5 MB
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Read / sign. The listing_images sub-query is itself filtered by
-- listing_images RLS, which follows listings RLS (approved, own, or admin).
create policy "Read images of visible listings"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'listing-images'
    and (
      exists (select 1 from public.listing_images li where li.storage_path = objects.name)
      or (storage.foldername(objects.name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

-- Upload: only into {your id}/{a listing you own}/..., and never onto a path
-- that an existing listing_images row already points to (prevents
-- "delete + re-upload with the same name" to swap an approved image).
create policy "Owners upload images for own listings"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.listings l
      where l.id::text = (storage.foldername(objects.name))[2]
        and l.owner_id = (select auth.uid())
    )
    and not exists (
      select 1 from public.listing_images li where li.storage_path = objects.name
    )
  );

-- No UPDATE policy on purpose: files cannot be overwritten or moved (no
-- upsert), so an approved image can never be silently replaced. To change a
-- picture, upload a new file + insert a new listing_images row, which sends
-- the listing back to 'pending' (trigger in 004).

create policy "Owners and admins delete image files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-images'
    and ((storage.foldername(objects.name))[1] = (select auth.uid())::text or public.is_admin())
  );
