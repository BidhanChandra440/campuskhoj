-- =============================================================================
-- CampusKhoj — 003: profiles, role helpers, signup trigger
--
-- Profile data is split in two tables because RLS works on ROWS, not columns:
--   * public.profiles         — public-safe columns only (name, avatar).
--                               Readable by others only when the user has
--                               public activity (policy in 006).
--   * public.profile_private  — role, phone, university. Readable only by the
--                               user themselves and admins. Never public.
--
-- Role security:
--   * Both rows are created by a trigger when a user signs up (Supabase Auth).
--   * Users may choose 'student' or 'business_owner' at signup. Anything else
--     (including 'admin') becomes 'student'.
--   * The role column is not updatable through the API (column grants in 006)
--     and a guard trigger blocks role changes from API roles as a backup.
--   * Admins are promoted manually in the Supabase dashboard / SQL editor.
-- =============================================================================

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 100),
  avatar_url  text check (char_length(avatar_url) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.profiles is 'Public-safe profile fields ONLY. Never add private columns here; use profile_private.';

create table public.profile_private (
  id             uuid primary key references public.profiles (id) on delete cascade,
  role           public.user_role not null default 'student',
  university_id  bigint references public.universities (id) on delete set null,
  phone          text check (phone ~ '^\+?[0-9][0-9 -]{5,19}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.profile_private is 'Private per-user data (role, phone, university). Owner and admins only.';

create index profile_private_university_id_idx on public.profile_private (university_id);
create index profile_private_role_idx on public.profile_private (role) where role <> 'student';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger profile_private_set_updated_at
  before update on public.profile_private
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Role helpers used by RLS policies.
-- SECURITY DEFINER so they can read profile_private without recursive RLS
-- checks; empty search_path so they cannot be hijacked by objects in other
-- schemas. They only ever reveal the CALLER's own role.
-- -----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profile_private where id = (select auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- -----------------------------------------------------------------------------
-- Create profile rows for every new auth user.
-- Signup metadata example (client side):
--   supabase.auth.signUp({ email, password,
--     options: { data: { full_name: 'Rahim', role: 'business_owner' } } })
-- user_metadata is user-controlled, so it is read ONLY here, ONLY at signup,
-- and only the two allowed values are honoured. No policy reads user_metadata.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(left(trim(new.raw_user_meta_data ->> 'full_name'), 100), ''));

  insert into public.profile_private (id, role)
  values (
    new.id,
    case
      when new.raw_user_meta_data ->> 'role' = 'business_owner' then 'business_owner'::public.user_role
      else 'student'::public.user_role   -- 'admin' or anything else is never honoured
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Defence in depth: even if column grants are loosened by mistake later,
-- API users (anon/authenticated) can never change a role — admins included.
-- Dashboard / SQL editor (postgres, service_role) is unaffected.
-- -----------------------------------------------------------------------------
create or replace function public.profile_private_guard_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and current_user in ('anon', 'authenticated') then
    raise exception 'Changing roles is not allowed through the API';
  end if;
  return new;
end;
$$;

create trigger profile_private_guard_role
  before update on public.profile_private
  for each row execute function public.profile_private_guard_role();
