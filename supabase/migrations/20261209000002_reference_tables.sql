-- =============================================================================
-- CampusKhoj — 002: reference data (areas, universities, categories, subcategories)
-- Readable by everyone, editable by admins only (policies in 006).
-- =============================================================================

create table public.areas (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null unique check (char_length(name) between 2 and 60),
  name_bn     text check (char_length(name_bn) <= 60),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
comment on table public.areas is 'Dhaka areas used to locate listings (Mirpur, Dhanmondi, ...).';

create table public.universities (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null unique check (char_length(name) between 2 and 150),
  short_name  text check (char_length(short_name) <= 20),
  area_id     bigint references public.areas (id) on delete set null,
  created_at  timestamptz not null default now()
);
comment on table public.universities is 'Universities students can pick on their profile and listings can be "near".';

create table public.categories (
  id           bigint generated always as identity primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null unique check (char_length(name) between 2 and 60),
  name_bn      text check (char_length(name_bn) <= 60),
  description  text check (char_length(description) <= 300),
  icon         text check (char_length(icon) <= 16),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);
comment on table public.categories is 'Top-level groups: accommodation, tutors, student-services. Slugs match the app''s CategoryId.';

create table public.subcategories (
  id           bigint generated always as identity primary key,
  category_id  bigint not null references public.categories (id) on delete restrict,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null check (char_length(name) between 2 and 60),
  icon         text check (char_length(icon) <= 16),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  unique (category_id, name),
  -- lets listings reference (subcategory_id, category_id) together so they can never disagree
  unique (id, category_id)
);
comment on table public.subcategories is 'e.g. Student Mess, Hostel, Home Tutor, Printing & Photocopy.';

create index subcategories_category_id_idx on public.subcategories (category_id);
create index universities_area_id_idx on public.universities (area_id);
