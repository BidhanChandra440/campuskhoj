-- =============================================================================
-- CampusKhoj — 005: favorites, reviews, reports, public views
-- =============================================================================

-- Favorites: private to each user.
create table public.favorites (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);
comment on table public.favorites is 'Listings a user has saved. Only visible to that user.';
create index favorites_listing_idx on public.favorites (listing_id);

-- Reviews: one per user per listing; cannot review your own listing (RLS in 006).
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 1000),
  is_hidden   boolean not null default false,   -- admin moderation
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (listing_id, user_id)
);
comment on table public.reviews is 'Ratings 1–5. Hidden reviews are only visible to the author and admins.';
create index reviews_user_idx on public.reviews (user_id);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- Only admins may hide / unhide a review.
create or replace function public.reviews_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_hidden is distinct from coalesce(old.is_hidden, false)
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    raise exception 'Only admins can hide or unhide reviews';
  end if;
  return new;
end;
$$;

create trigger reviews_guard
  before insert or update on public.reviews
  for each row execute function public.reviews_guard();

-- Reports: a user flags exactly one listing OR one review.
create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id   uuid references public.listings (id) on delete cascade,
  review_id    uuid references public.reviews (id) on delete cascade,
  reason       public.report_reason not null,
  details      text check (char_length(details) <= 1000),
  status       public.report_status not null default 'open',
  admin_note   text check (char_length(admin_note) <= 1000),
  resolved_by  uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  check (num_nonnulls(listing_id, review_id) = 1)
);
comment on table public.reports is 'User reports. Visible to the reporter and admins only.';
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_listing_idx on public.reports (listing_id);
create index reports_review_idx on public.reports (review_id);
create index reports_resolved_by_idx on public.reports (resolved_by);

-- -----------------------------------------------------------------------------
-- Views
-- -----------------------------------------------------------------------------

-- Average rating per listing. security_invoker = true → respects reviews RLS,
-- so the public only aggregates visible reviews on approved listings.
create view public.listing_ratings
with (security_invoker = true) as
  select listing_id,
         round(avg(rating)::numeric, 1) as average_rating,
         count(*)::integer              as review_count
  from public.reviews
  where not is_hidden
  group by listing_id;

-- Public-safe profile data (name + avatar). security_invoker = true: it runs
-- with the CALLER's rights, so profiles RLS (006) decides which rows appear.
-- No RLS bypass. profiles holds no private columns, and role/phone/university
-- live in profile_private, which this view does not touch.
create view public.public_profiles
with (security_invoker = true) as
  select id, full_name, avatar_url
  from public.profiles;
comment on view public.public_profiles is 'Name + avatar only. Runs with caller rights; rows limited by profiles RLS.';
