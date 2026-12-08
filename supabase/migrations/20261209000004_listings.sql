-- =============================================================================
-- CampusKhoj — 004: listings, listing images, moderation guard, status history
-- =============================================================================

create table public.listings (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category_id       bigint not null references public.categories (id) on delete restrict,
  subcategory_id    bigint not null,
  area_id           bigint not null references public.areas (id) on delete restrict,
  university_id     bigint references public.universities (id) on delete set null,

  title             text not null check (char_length(title) between 5 and 120),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140),
  description       text not null check (char_length(description) between 20 and 3000),
  price             integer check (price >= 0 and price <= 10000000),     -- BDT, null = "price on request"
  price_unit        text check (char_length(price_unit) <= 20),            -- '/month', '/hour', '/page'
  address_hint      text check (char_length(address_hint) <= 200),         -- e.g. 'Near Mirpur 10 circle'

  -- PUBLIC once approved: the owner chooses to publish these.
  contact_phone     text check (contact_phone ~ '^\+?[0-9][0-9 -]{5,19}$'),
  whatsapp          text check (whatsapp ~ '^\+?[0-9][0-9 -]{5,19}$'),

  -- Moderation & monetisation: admin-only (enforced by listings_guard trigger).
  status            public.listing_status not null default 'draft',
  rejection_reason  text check (char_length(rejection_reason) <= 500),
  is_featured       boolean not null default false,
  featured_until    timestamptz,
  reviewed_by       uuid references public.profiles (id) on delete set null,
  reviewed_at       timestamptz,

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- subcategory must belong to the chosen category
  foreign key (subcategory_id, category_id)
    references public.subcategories (id, category_id) on delete restrict
);
comment on table public.listings is 'Directory entries. Public can only see status = approved.';

create index listings_status_created_idx on public.listings (status, created_at desc);
create index listings_owner_id_idx       on public.listings (owner_id);
create index listings_category_id_idx    on public.listings (category_id);
create index listings_subcategory_id_idx on public.listings (subcategory_id, category_id);
create index listings_area_id_idx        on public.listings (area_id);
create index listings_university_id_idx  on public.listings (university_id);
create index listings_featured_idx       on public.listings (featured_until) where is_featured;
create index listings_reviewed_by_idx    on public.listings (reviewed_by);

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Moderation guard. Runs for every INSERT/UPDATE.
-- Non-admin API users:
--   * may only create listings as 'draft' or 'pending'
--   * may only move a listing to draft / pending / archived
--   * may never touch is_featured, featured_until, rejection_reason,
--     reviewed_by, reviewed_at or owner_id
--   * editing an approved listing sends it back to 'pending' for re-review
-- Admins: approved/rejected changes are stamped with reviewer + time,
--         and an admin can never approve/reject a listing they own.
-- NOTE: the admin/non-admin split relies on current_user. Never add a
-- SECURITY DEFINER function that updates listings on a user's behalf, or it
-- would run as the function owner and skip these checks.
-- -----------------------------------------------------------------------------
create or replace function public.listings_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  api_user boolean := current_user in ('anon', 'authenticated');
begin
  if not api_user or public.is_admin() then
    if tg_op = 'UPDATE'
       and new.status is distinct from old.status
       and new.status in ('approved', 'rejected') then
      -- an admin who also owns listings (e.g. promoted later) must not approve their own
      if api_user and new.owner_id = (select auth.uid()) then
        raise exception 'You cannot approve or reject your own listing';
      end if;
      new.reviewed_by := (select auth.uid());
      new.reviewed_at := now();
      if new.status = 'approved' then
        new.rejection_reason := null;   -- clear any stale reason from an earlier rejection
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'pending') then
      raise exception 'New listings must be draft or pending';
    end if;
    new.is_featured      := false;
    new.featured_until   := null;
    new.rejection_reason := null;
    new.reviewed_by      := null;
    new.reviewed_at      := null;
    return new;
  end if;

  -- UPDATE by a non-admin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Listing ownership cannot be changed';
  end if;

  if new.is_featured      is distinct from old.is_featured
     or new.featured_until   is distinct from old.featured_until
     or new.rejection_reason is distinct from old.rejection_reason
     or new.reviewed_by      is distinct from old.reviewed_by
     or new.reviewed_at      is distinct from old.reviewed_at then
    raise exception 'Only admins can change moderation or featured fields';
  end if;

  if new.status is distinct from old.status
     and new.status not in ('draft', 'pending', 'archived') then
    raise exception 'Only admins can approve or reject listings';
  end if;

  -- Editing the content of an approved listing requires re-approval.
  if old.status = 'approved' and new.status = 'approved'
     and (new.title, new.description, new.price, new.price_unit, new.address_hint,
          new.contact_phone, new.whatsapp, new.category_id, new.subcategory_id,
          new.area_id, new.university_id, new.slug)
         is distinct from
         (old.title, old.description, old.price, old.price_unit, old.address_hint,
          old.contact_phone, old.whatsapp, old.category_id, old.subcategory_id,
          old.area_id, old.university_id, old.slug) then
    new.status := 'pending';
  end if;

  return new;
end;
$$;

create trigger listings_guard
  before insert or update on public.listings
  for each row execute function public.listings_guard();

-- -----------------------------------------------------------------------------
-- Audit trail of every status change (written only by trigger).
-- -----------------------------------------------------------------------------
create table public.listing_status_history (
  id          bigint generated always as identity primary key,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  old_status  public.listing_status,
  new_status  public.listing_status not null,
  changed_by  uuid references public.profiles (id) on delete set null,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);
comment on table public.listing_status_history is 'Append-only audit log of listing status changes. Written by trigger only.';

create index listing_status_history_listing_idx on public.listing_status_history (listing_id, created_at desc);
create index listing_status_history_changed_by_idx on public.listing_status_history (changed_by);

create or replace function public.log_listing_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.listing_status_history (listing_id, old_status, new_status, changed_by, note)
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      (select auth.uid()),
      case when new.status = 'rejected' then new.rejection_reason end
    );
  end if;
  return null;
end;
$$;

create trigger listings_log_status
  -- not "update of status": that would miss status changes made by listings_guard
  after insert or update on public.listings
  for each row execute function public.log_listing_status_change();

-- -----------------------------------------------------------------------------
-- Listing images. Files live in the private 'listing-images' storage bucket
-- at:  {owner_id}/{listing_id}/{file name}
-- -----------------------------------------------------------------------------
create table public.listing_images (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings (id) on delete cascade,
  storage_path  text not null unique check (char_length(storage_path) <= 300),
  alt_text      text check (char_length(alt_text) <= 150),
  sort_order    integer not null default 0 check (sort_order between 0 and 50),
  created_at    timestamptz not null default now()
);
comment on table public.listing_images is 'Image metadata; visibility follows the parent listing.';

create index listing_images_listing_idx on public.listing_images (listing_id, sort_order);

-- -----------------------------------------------------------------------------
-- Adding an image (or changing alt text) on an approved listing sends it back
-- for review, so owners cannot swap in unreviewed pictures after approval.
-- Runs as the caller (not SECURITY DEFINER): the UPDATE below goes through the
-- normal listings RLS + listings_guard, which allow approved -> pending.
-- -----------------------------------------------------------------------------
create or replace function public.listing_images_require_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    update public.listings
       set status = 'pending'
     where id = new.listing_id
       and status = 'approved';
  end if;
  return null;
end;
$$;

create trigger listing_images_require_review
  after insert or update of alt_text on public.listing_images
  for each row execute function public.listing_images_require_review();
