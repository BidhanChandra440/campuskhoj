# CampusKhoj Database (Supabase / PostgreSQL)

This folder holds the database design for CampusKhoj. **Nothing here has been run against any database yet.**
Review the files, then apply them yourself (see [Applying the migrations](#applying-the-migrations)).

```
supabase/
  migrations/
    20261209000001_extensions_enums_helpers.sql  enums, updated_at helper
    20261209000002_reference_tables.sql          areas, universities, categories, subcategories
    20261209000003_profiles_and_auth.sql         profiles, role helpers, signup trigger
    20261209000004_listings.sql                  listings, moderation guard, status history, images
    20261209000005_engagement.sql                favorites, reviews, reports, public views
    20261209000006_rls_policies.sql              grants + Row Level Security policies
    20261209000007_storage.sql                   private 'listing-images' bucket + policies
  seed.sql                                       reference data only (no users, no listings)
```

## Roles

| Role | Can do |
|---|---|
| **Visitor** (not logged in) | Browse approved listings, their images, visible reviews and ratings; read areas, universities and categories. |
| **Student** | Everything a visitor can, plus: manage own profile, save favorites, write one review per approved listing, report listings and reviews. |
| **Business owner** | Everything a student can, plus: create listings, edit, archive and delete **their own** listings, upload images for them, submit them for approval. They **cannot** approve their own listings or make them featured. |
| **Admin** | Approve or reject listings, feature listings, hide reviews, handle reports, manage reference data, read all profiles. |

Users choose *Student* or *Business owner* when they sign up:
```ts
supabase.auth.signUp({ email, password, options: { data: { full_name: "Rahim", role: "business_owner" } } })
```
Any other value, including `"admin"`, becomes `student`.

**Making someone an admin** can only be done by you in the Supabase dashboard (SQL editor or Table editor):
```sql
update public.profile_private set role = 'admin' where id = '<user uuid>';
```

## Tables

| Table | Purpose |
|---|---|
| `profiles` | **Public-safe** fields only: name and avatar. Created automatically at signup. Other people can see a row only if that user owns an approved listing or wrote a visible review. |
| `profile_private` | **Private** fields: `role`, `phone`, `university_id`. Only the user themselves and admins can read it. Created automatically at signup. |
| `areas` | Dhaka areas (Mirpur, Dhanmondi, …). |
| `universities` | Universities for profiles and "near campus" listings. |
| `categories` | Accommodation, Tutors, Student Services. Slugs match `CategoryId` in `src/types/listing.ts`. |
| `subcategories` | Student Mess, Hostel, Home Tutor, Printing & Photocopy, … Each belongs to one category. |
| `listings` | The directory entries. A listing's subcategory always matches its category (enforced by a composite foreign key). |
| `listing_images` | Image metadata. The files themselves are in Storage at `{owner_id}/{listing_id}/{file}`. |
| `listing_status_history` | Automatic log of every status change: who changed it and when. |
| `favorites` | Listings a user saved. Private. |
| `reviews` | Ratings from 1 to 5 plus a comment. One per user per listing; owners can't review their own listings. |
| `reports` | A user flags one listing **or** one review. Only the reporter and admins can see it. |

**Views**
- `listing_ratings`: average rating and review count per listing. It respects RLS, so it only counts reviews the caller is allowed to see.
- `public_profiles`: `id`, `full_name` and `avatar_url`. It's a `security_invoker` view, so it runs with the caller's own rights and the `profiles` RLS decides which rows appear. It bypasses nothing.

### Relationships
```
auth.users 1─1 profiles 1─1 profile_private
                   │
                profiles 1─N listings N─1 categories 1─N subcategories
                   │            │  └─N─1 areas, universities
                   │            ├─1─N listing_images
                   │            └─1─N listing_status_history
                   ├─1─N favorites  N─1 listings
                   ├─1─N reviews    N─1 listings
                   └─1─N reports    N─1 listings | reviews
```

## Listing workflow
```
draft ──owner──▶ pending ──admin──▶ approved
                    │                  │  owner edits content ─▶ back to pending
                    └──admin──▶ rejected ──owner fixes──▶ pending
any status ──owner/admin──▶ archived
```
- Only `approved` listings are visible to the public.
- The **`listings_guard` trigger** enforces these rules inside the database, so they hold even if someone calls the API directly:
  - Users who aren't admins can only move a listing to draft, pending or archived.
  - They can't change `is_featured`, `featured_until`, `rejection_reason`, `reviewed_by`, `reviewed_at` or `owner_id`.
  - Editing an approved listing sends it back for review.
- When an admin approves or rejects a listing, `reviewed_by` and `reviewed_at` are filled in automatically.

## Featured listings (future monetisation)
`is_featured` and `featured_until` can only be set by admins. To show featured listings, the app should filter with
`is_featured and (featured_until is null or featured_until > now())`.
When payments come later, add a `featured_orders` table and let a trusted server process (not the browser) set these columns.

## Security model
1. **RLS is enabled on every table.** Nothing is readable unless a policy allows it.
2. **Column privileges.** Supabase normally gives API users access to every column, so migration 006 removes that access and grants back only what's needed:
   - Users can update only `full_name` and `avatar_url` (in `profiles`) and `university_id` and `phone` (in `profile_private`). **`role` is not updatable through the API, not even by admins.** A second trigger (`profile_private_guard_role`) blocks role changes as a backup.
   - `owner_id`, `user_id` and `reporter_id` are always filled in from the logged-in user (`auth.uid()`), so users can't pretend to be someone else.
3. **Private data.**
   - Profile data is split into two tables because RLS controls rows, not columns. `profiles` contains nothing private. `profile_private` (role, phone, university) can be read only by the user themselves and by admins.
   - **Never add a private column to `profiles`.** It would become readable by anyone who can see that row.
   - A listing's own `contact_phone` and `whatsapp` are public once it's approved, because the owner chose to publish them.
4. **Images.** See [Listing images and signed URLs](#listing-images-and-signed-urls).
5. **Helper functions.** `is_admin()` and `current_user_role()` are `SECURITY DEFINER` functions with an empty `search_path`, which stops policies from looping back on themselves and stops search-path hijacking. They only tell the caller their own role.
6. **Keys.**
   - The app only ever needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Put them in `.env.local`, which git already ignores.
   - **Never** put the `service_role` key in the Next.js app, in a `NEXT_PUBLIC_*` variable, or in git. It bypasses RLS completely.

### Known limitations / review notes
- Anonymous visitors can read every column of an approved listing, including `reviewed_by` (the admin's user id). That id is not linked to anything else visible. Limit the columns with a view later if that matters to you.
- Deleting a listing also deletes its `listing_status_history`. Switch to archiving only if you need a permanent audit trail.
- **Never add a `SECURITY DEFINER` function that updates listings** on a user's behalf. The admin checks in `listings_guard` use `current_user`, so such a function would skip them.
- Anyone can sign up as a business owner. Listings still need admin approval before anyone sees them. Add owner verification later if spam becomes a problem.
- Users can create many draft listings and reports. Add rate limiting (for example in a server action or an Edge Function) before a public launch.
- Search for now is `ilike` on the title. Add Postgres full-text search or a `pg_trgm` index when the data grows.
- Role changes only happen in the dashboard. An in-app admin panel for promoting users would need a server-side admin route.

## Listing images and signed URLs
The `listing-images` bucket is **private**. Nothing in it has a public URL.

**Uploading (business owner, in the browser):**
1. Create the listing first, so you have its `id`.
2. Upload the file to `{owner_id}/{listing_id}/{random-uuid}.webp` with `supabase.storage.from('listing-images').upload(path, file)`. Do **not** use `upsert`: overwriting is blocked on purpose.
3. Insert a `listing_images` row with the same `storage_path`.

If the listing was already approved, adding an image sends it back to `pending` for review.

**Showing images (anyone):**
```ts
// Next.js server component, using @supabase/ssr with the ANON key + the visitor's cookies
const { data } = await supabase.storage
  .from("listing-images")
  .createSignedUrls(images.map((i) => i.storage_path), 60 * 60); // valid for 1 hour
```
Supabase Storage creates a signed URL only if the caller passes the **SELECT policy on `storage.objects`**, and it checks that with the caller's own session. That policy allows:
- images that have a `listing_images` row the caller can see. That row is filtered by the `listing_images` RLS, which follows the listing's: approved listings for everyone, plus the caller's own listings, plus everything for admins.
- files in the caller's own folder (`{their user id}/…`).
- everything, for admins.

So a visitor or student asking to sign an image of a draft, pending, rejected or archived listing gets "Object not found", and no URL is created. The service-role key is never needed. It must stay out of the browser, out of `NEXT_PUBLIC_*` variables and out of git.

**Rules that stop image swaps:**
- No UPDATE policy on storage files, so a file can't be overwritten or moved.
- Upload is blocked for any path an existing `listing_images` row already uses, so "delete, then re-upload with the same name" doesn't work.
- New images on an approved listing send it back to `pending`.

**Limitation:** a signed URL stays valid until it expires, even if the listing is unapproved in the meantime. Keep expiry short (1 hour is suggested), and don't cache pages that contain signed URLs for longer than that.

## Applying the migrations
These steps are for **you** to run when you're ready. Nothing has been run yet.

```bash
npm i -D supabase                 # Supabase CLI (dev dependency)
npx supabase init                 # creates supabase/config.toml (keeps these files)
npx supabase start                # local Postgres in Docker, for safe testing
npx supabase db reset             # applies migrations + seed.sql locally
# when happy with local testing:
npx supabase link --project-ref <your-project-ref>
npx supabase db push              # applies migrations to the hosted project
```
Test locally first, then try every rule in the Security model section as an anonymous user, a student, a business owner and an admin.
