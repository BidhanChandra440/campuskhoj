-- =============================================================================
-- CampusKhoj — 006: privileges + Row Level Security
--
-- Two layers:
--   1. GRANTs decide which tables/columns the API roles can touch at all.
--      Supabase grants everything to anon/authenticated by default, so we
--      revoke first and grant back only what is needed.
--   2. RLS policies decide which ROWS each user can see/change.
-- Plus the trigger guards in 003/004/005 for rules RLS cannot express.
--
-- (select auth.uid()) is wrapped in a sub-select so Postgres evaluates it once
-- per query instead of once per row.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Enable RLS everywhere
-- -----------------------------------------------------------------------------
alter table public.areas                  enable row level security;
alter table public.universities           enable row level security;
alter table public.categories             enable row level security;
alter table public.subcategories          enable row level security;
alter table public.profiles               enable row level security;
alter table public.profile_private        enable row level security;
alter table public.listings               enable row level security;
alter table public.listing_images         enable row level security;
alter table public.listing_status_history enable row level security;
alter table public.favorites              enable row level security;
alter table public.reviews                enable row level security;
alter table public.reports                enable row level security;

-- -----------------------------------------------------------------------------
-- Table / column privileges
-- -----------------------------------------------------------------------------
revoke all on
  public.areas, public.universities, public.categories, public.subcategories,
  public.profiles, public.profile_private, public.listings, public.listing_images, public.listing_status_history,
  public.favorites, public.reviews, public.reports,
  public.listing_ratings, public.public_profiles
from anon, authenticated;

-- Reference data: everyone reads; admins write (RLS restricts writes to admins).
grant select on public.areas, public.universities, public.categories, public.subcategories to anon, authenticated;
grant insert, update, delete on public.areas, public.universities, public.categories, public.subcategories to authenticated;

-- profiles holds public-safe columns only; RLS limits which rows are visible.
grant select on public.profiles to anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
-- profile_private: no anon access; role is NOT in the update grant.
grant select on public.profile_private to authenticated;
grant update (university_id, phone) on public.profile_private to authenticated;

-- Listings: owner_id defaults to auth.uid() and moderation columns are not insertable.
grant select on public.listings to anon, authenticated;
grant insert (category_id, subcategory_id, area_id, university_id, title, slug, description,
              price, price_unit, address_hint, contact_phone, whatsapp, status)
  on public.listings to authenticated;
-- Moderation columns are updatable only so admins can use them; listings_guard blocks everyone else.
grant update (category_id, subcategory_id, area_id, university_id, title, slug, description,
              price, price_unit, address_hint, contact_phone, whatsapp, status,
              rejection_reason, is_featured, featured_until)
  on public.listings to authenticated;
grant delete on public.listings to authenticated;

grant select on public.listing_images to anon, authenticated;
grant insert (listing_id, storage_path, alt_text, sort_order) on public.listing_images to authenticated;
grant update (alt_text, sort_order) on public.listing_images to authenticated;
grant delete on public.listing_images to authenticated;

grant select on public.listing_status_history to authenticated;   -- written by trigger only

grant select, delete on public.favorites to authenticated;
grant insert (listing_id) on public.favorites to authenticated;

grant select on public.reviews to anon, authenticated;
grant insert (listing_id, rating, comment) on public.reviews to authenticated;
grant update (rating, comment, is_hidden) on public.reviews to authenticated;  -- is_hidden: admins only (reviews_guard)
grant delete on public.reviews to authenticated;

grant select on public.reports to authenticated;
grant insert (listing_id, review_id, reason, details) on public.reports to authenticated;
grant update (status, admin_note, resolved_by, resolved_at) on public.reports to authenticated;  -- admins only (RLS)
grant delete on public.reports to authenticated;

grant select on public.listing_ratings, public.public_profiles to anon, authenticated;

-- Helper functions: callable by API roles (they only reveal the caller's own role).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_listing_status_change() from public, anon, authenticated;
-- (Trigger functions cannot be called directly anyway; revoked for tidiness.)

-- -----------------------------------------------------------------------------
-- Reference tables
-- -----------------------------------------------------------------------------
create policy "Anyone can read areas" on public.areas
  for select to anon, authenticated using (true);
create policy "Admins manage areas" on public.areas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone can read universities" on public.universities
  for select to anon, authenticated using (true);
create policy "Admins manage universities" on public.universities
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone can read categories" on public.categories
  for select to anon, authenticated using (true);
create policy "Admins manage categories" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone can read subcategories" on public.subcategories
  for select to anon, authenticated using (true);
create policy "Admins manage subcategories" on public.subcategories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Profiles
-- profiles (name, avatar) is visible to others only if the user already
-- appears publicly: owner of an approved listing, or author of a visible
-- review on an approved listing. Everyone else is invisible to the public.
-- No insert policies (signup trigger creates rows). No delete policies
-- (deleting the auth user cascades).
-- -----------------------------------------------------------------------------
create policy "Public reads profiles with public activity" on public.profiles
  for select to anon, authenticated
  using (
    id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.listings l
      where l.owner_id = profiles.id and l.status = 'approved')
    or exists (
      select 1 from public.reviews r
      join public.listings l on l.id = r.listing_id
      where r.user_id = profiles.id and not r.is_hidden and l.status = 'approved')
  );

create policy "Users update own profile; admins update any" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "Users read own private profile; admins read all" on public.profile_private
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy "Users update own private profile; admins update any" on public.profile_private
  for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

-- -----------------------------------------------------------------------------
-- Listings
-- -----------------------------------------------------------------------------
create policy "Public reads approved; owners read own; admins read all" on public.listings
  for select to anon, authenticated
  using (
    status = 'approved'
    or owner_id = (select auth.uid())
    or public.is_admin()
  );

create policy "Business owners create own listings" on public.listings
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and public.current_user_role() = 'business_owner'
  );

create policy "Owners update own listings; admins update any" on public.listings
  for update to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin())
  with check (owner_id = (select auth.uid()) or public.is_admin());

create policy "Owners delete own listings; admins delete any" on public.listings
  for delete to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin());

-- -----------------------------------------------------------------------------
-- Listing images — visibility follows the parent listing (the sub-query is
-- itself filtered by the listings SELECT policy above).
-- -----------------------------------------------------------------------------
create policy "Images visible when listing is visible" on public.listing_images
  for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));

create policy "Owners add images to own listings" on public.listing_images
  for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
        and storage_path like (l.owner_id::text || '/' || l.id::text || '/%')
    )
  );

create policy "Owners update own images; admins any" on public.listing_images
  for update to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  );

create policy "Owners delete own images; admins any" on public.listing_images
  for delete to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  );

-- -----------------------------------------------------------------------------
-- Status history — owners see their listings' history, admins see all.
-- -----------------------------------------------------------------------------
create policy "Owners and admins read status history" on public.listing_status_history
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  );

-- -----------------------------------------------------------------------------
-- Favorites — strictly private.
-- -----------------------------------------------------------------------------
create policy "Users read own favorites" on public.favorites
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users favorite approved listings" on public.favorites
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.listings l where l.id = listing_id and l.status = 'approved')
  );

create policy "Users remove own favorites" on public.favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Reviews
-- -----------------------------------------------------------------------------
create policy "Public reads visible reviews on approved listings" on public.reviews
  for select to anon, authenticated
  using (
    (not is_hidden and exists (select 1 from public.listings l where l.id = listing_id and l.status = 'approved'))
    or user_id = (select auth.uid())
    or public.is_admin()
  );

create policy "Users review approved listings they do not own" on public.reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
        and l.owner_id <> (select auth.uid())
    )
  );

create policy "Users edit own reviews; admins moderate" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Users delete own reviews; admins any" on public.reviews
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- -----------------------------------------------------------------------------
-- Reports — reporter and admins only.
-- -----------------------------------------------------------------------------
create policy "Reporters read own reports; admins read all" on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

create policy "Users report content they can see" on public.reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (listing_id is null or exists (select 1 from public.listings l where l.id = listing_id))
    and (review_id  is null or exists (select 1 from public.reviews  r where r.id = review_id))
  );

create policy "Admins handle reports" on public.reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins delete reports" on public.reports
  for delete to authenticated
  using (public.is_admin());
