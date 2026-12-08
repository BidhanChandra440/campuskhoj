-- =============================================================================
-- CampusKhoj — 001: enums and generic helpers
-- NOTE: Review before applying. Apply with `supabase db push` (never run blindly).
-- =============================================================================

-- Account roles. 'admin' can never be self-assigned (see 003_profiles_and_auth).
create type public.user_role as enum ('student', 'business_owner', 'admin');

-- Listing moderation workflow:
--   draft -> pending (owner submits) -> approved | rejected (admin only)
--   any   -> archived (owner or admin)
create type public.listing_status as enum ('draft', 'pending', 'approved', 'rejected', 'archived');

create type public.report_reason as enum ('spam', 'scam_or_fraud', 'wrong_information', 'inappropriate', 'duplicate', 'other');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

-- Keeps updated_at current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
