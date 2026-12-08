// CampusKhoj database security tests.
//
// Applies supabase/migrations/*.sql and seed.sql to a throwaway in-memory
// Postgres (PGlite) with a small Supabase stub (supabase_stub.sql: roles,
// auth.uid(), storage tables), then checks RLS, grants and triggers as
// anon, students, business owners and admins.
//
// Run:  npm run test:db
//
// It never connects to Supabase or any real database. It does NOT test the
// real Supabase Storage/Auth services (e.g. signed URL generation itself).
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const db = new PGlite();
let pass = 0, fail = 0;
const failures = [];

// ---------- helpers ----------
async function asUser(who, sql, params = []) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [who === "anon" ? "" : who]);
  await db.exec(`set role ${who === "anon" ? "anon" : "authenticated"}`);
  try { return await db.query(sql, params); }
  finally { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub', '', false)"); }
}
async function su(sql, params = []) { await db.exec("reset role"); return db.query(sql, params); }

function record(ok, name, detail) {
  if (ok) { pass++; console.log("  PASS", name); }
  else { fail++; failures.push(`${name} — ${detail}`); console.log("  FAIL", name, "—", detail); }
}
async function expectOk(name, who, sql, params) {
  try { const r = await asUser(who, sql, params); record(true, name); return r; }
  catch (e) { record(false, name, "unexpected error: " + e.message); }
}
async function expectError(name, who, sql, params, re) {
  try { await asUser(who, sql, params); record(false, name, "expected an error, but it succeeded"); }
  catch (e) { record(!re || re.test(e.message), name, re && !re.test(e.message) ? "wrong error: " + e.message : ""); }
}
async function expectRows(name, who, sql, params, n) {
  try { const r = await asUser(who, sql, params); const got = r.affectedRows ?? r.rows.length;
        const count = /^\s*select/i.test(sql) ? r.rows.length : got;
        record(count === n, name, `expected ${n} rows, got ${count}`); return r; }
  catch (e) { record(false, name, "unexpected error: " + e.message); }
}
async function expectValue(name, sql, params, expected) {
  const r = await su(sql, params); const v = Object.values(r.rows[0] ?? {})[0];
  record(String(v) === String(expected), name, `expected ${expected}, got ${v}`);
}
const section = (t) => console.log("\n" + t);

// ---------- apply ----------
section("Applying Supabase stub + migrations + seed");
await db.exec(fs.readFileSync(path.join(HERE, "supabase_stub.sql"), "utf8"));
const migDir = path.join(ROOT, "supabase/migrations");
for (const f of fs.readdirSync(migDir).sort()) {
  try { await db.exec(fs.readFileSync(path.join(migDir, f), "utf8")); record(true, "apply " + f); }
  catch (e) { record(false, "apply " + f, e.message); console.log("\nStopping: migration failed."); process.exit(1); }
}
try { await db.exec(fs.readFileSync(path.join(ROOT, "supabase/seed.sql"), "utf8")); record(true, "apply seed.sql"); }
catch (e) { record(false, "apply seed.sql", e.message); process.exit(1); }
await expectValue("seed: 7 areas", "select count(*) from public.areas", [], 7);
await expectValue("seed: 3 categories", "select count(*) from public.categories", [], 3);
await expectValue("seed: 11 subcategories", "select count(*) from public.subcategories", [], 11);
await expectValue("seed: 9 universities", "select count(*) from public.universities", [], 9);
await db.exec(fs.readFileSync(path.join(ROOT, "supabase/seed.sql"), "utf8"));
await expectValue("seed is re-runnable (still 7 areas)", "select count(*) from public.areas", [], 7);

// ---------- users (signup) ----------
section("Signup trigger & roles");
const signup = async (email, meta) => (await su(
  "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, meta])).rows[0].id;
const STUDENT = await signup("s@demo.test", { full_name: "Student One", role: "student" });
const STUDENT2 = await signup("s2@demo.test", { full_name: "Student Two" });
const OWNER = await signup("o@demo.test", { full_name: "Owner One", role: "business_owner" });
const OWNER2 = await signup("o2@demo.test", { full_name: "Owner Two", role: "business_owner" });
const SNEAKY = await signup("x@demo.test", { full_name: "Sneaky", role: "admin" });
const ADMIN = await signup("a@demo.test", { full_name: "Admin" });
await su("update public.profile_private set role = 'admin' where id = $1", [ADMIN]);   // dashboard promotion

await expectValue("signup creates profiles row", "select count(*) from public.profiles", [], 6);
await expectValue("signup creates profile_private row", "select count(*) from public.profile_private", [], 6);
await expectValue("role 'admin' in signup metadata becomes student", "select role from public.profile_private where id=$1", [SNEAKY], "student");
await expectValue("no role in metadata becomes student", "select role from public.profile_private where id=$1", [STUDENT2], "student");
await expectValue("business_owner in metadata is honoured", "select role from public.profile_private where id=$1", [OWNER], "business_owner");
await expectValue("dashboard (postgres) can promote admin", "select role from public.profile_private where id=$1", [ADMIN], "admin");

section("Profiles & private data");
await expectError("anon cannot read profile_private", "anon", "select * from public.profile_private", [], /permission denied/);
await expectRows("student reads only own profile_private", STUDENT, "select * from public.profile_private", [], 1);
await expectRows("admin reads all profile_private", ADMIN, "select * from public.profile_private", [], 6);
await expectOk("student updates own phone", STUDENT, "update public.profile_private set phone = '+8801700000000' where id = auth.uid()");
await expectRows("student cannot update another user's phone", STUDENT, "update public.profile_private set phone='0123456' where id=$1", [STUDENT2], 0);
await expectError("student cannot change own role", STUDENT, "update public.profile_private set role='admin' where id=auth.uid()", [], /permission denied/);
await expectError("sneaky cannot change own role", SNEAKY, "update public.profile_private set role='business_owner' where id=auth.uid()", [], /permission denied/);
await expectError("even admin cannot change roles via API", ADMIN, "update public.profile_private set role='admin' where id=$1", [STUDENT], /permission denied/);
await expectError("profiles has no phone column (not leakable)", "anon", "select phone from public.profiles", [], /does not exist/);
await expectError("anon cannot insert profiles", "anon", "insert into public.profiles (id) values (gen_random_uuid())", [], /permission denied/);
await expectRows("anon sees no profiles before any public activity", "anon", "select * from public.public_profiles", [], 0);
await expectRows("student sees only own profile before public activity", STUDENT, "select * from public.public_profiles", [], 1);
await expectOk("user updates own full_name", STUDENT, "update public.profiles set full_name='Student 1' where id=auth.uid()");

// ---------- reference data ----------
section("Reference tables");
await expectRows("anon reads categories", "anon", "select * from public.categories", [], 3);
await expectError("anon cannot insert area", "anon", "insert into public.areas (slug,name) values ('x','X')", [], /permission denied/);
await expectError("student cannot insert area", STUDENT, "insert into public.areas (slug,name) values ('gulshan','Gulshan')", [], /row-level security/);
await expectOk("admin inserts area", ADMIN, "insert into public.areas (slug,name) values ('gulshan','Gulshan')");

// ---------- listings ----------
section("Listings: creation & approval");
const ids = async () => (await su(`select (select id from public.categories where slug='accommodation') c,
  (select id from public.subcategories where slug='student-mess') s,
  (select id from public.subcategories where slug='home-tutor') t,
  (select id from public.areas where slug='mirpur') a`)).rows[0];
const { c, s, t, a } = await ids();
const L = (slug, status = "pending") => [`insert into public.listings (category_id, subcategory_id, area_id, title, slug, description, price, price_unit, contact_phone, status)
  values ($1,$2,$3,'Demo Mess Listing','${slug}','A demo listing description that is long enough.',4500,'/month','+8801711111111','${status}') returning id`, [c, s, a]];

await expectError("student cannot create a listing", STUDENT, ...L("stu-listing"), /row-level security/);
await expectError("owner cannot create a listing as approved", OWNER, ...L("pre-approved", "approved"), /must be draft or pending/);
await expectError("owner cannot set owner_id on insert", OWNER,
  `insert into public.listings (owner_id, category_id, subcategory_id, area_id, title, slug, description) values ($1,$2,$3,$4,'Hijacked title','hijack','A description that is long enough.')`, [OWNER2, c, s, a], /permission denied/);
await expectError("owner cannot set is_featured on insert", OWNER,
  `insert into public.listings (category_id, subcategory_id, area_id, title, slug, description, is_featured) values ($1,$2,$3,'Featured title','feat','A description that is long enough.', true)`, [c, s, a], /permission denied/);
await expectError("subcategory must belong to category", OWNER,
  `insert into public.listings (category_id, subcategory_id, area_id, title, slug, description) values ($1,$2,$3,'Mismatch title','mismatch','A description that is long enough.')`, [c, t, a], /foreign key/);
const r1 = await expectOk("owner creates a pending listing", OWNER, ...L("mess-one"));
const LIST1 = r1?.rows[0]?.id;
const r2 = await expectOk("owner2 creates a pending listing", OWNER2, ...L("mess-two"));
const LIST2 = r2?.rows[0]?.id;
await expectValue("owner_id defaults to the logged-in user", "select owner_id from public.listings where id=$1", [LIST1], OWNER);

await expectRows("anon cannot see pending listing", "anon", "select * from public.listings", [], 0);
await expectRows("student cannot see pending listing", STUDENT, "select * from public.listings", [], 0);
await expectRows("owner sees only own listing", OWNER, "select * from public.listings", [], 1);
await expectRows("admin sees all listings", ADMIN, "select * from public.listings", [], 2);

await expectError("owner cannot approve own listing", OWNER, "update public.listings set status='approved' where id=$1", [LIST1], /Only admins can approve/);
await expectError("owner cannot reject own listing", OWNER, "update public.listings set status='rejected' where id=$1", [LIST1], /Only admins can approve/);
await expectError("owner cannot feature own listing", OWNER, "update public.listings set is_featured=true where id=$1", [LIST1], /Only admins/);
await expectError("owner cannot change owner_id", OWNER, "update public.listings set owner_id=$2 where id=$1", [LIST1, OWNER2], /permission denied/);
await expectError("owner cannot set reviewed_by", OWNER, "update public.listings set reviewed_by=auth.uid() where id=$1", [LIST1], /permission denied/);
await expectRows("owner2 cannot update owner1's listing", OWNER2, "update public.listings set title='Taken over!' where id=$1", [LIST1], 0);
await expectRows("owner2 cannot delete owner1's listing", OWNER2, "delete from public.listings where id=$1", [LIST1], 0);
await expectRows("student cannot update a listing", STUDENT, "update public.listings set status='approved' where id=$1", [LIST1], 0);

await expectOk("admin approves listing 1", ADMIN, "update public.listings set status='approved' where id=$1", [LIST1]);
await expectValue("approval stamps reviewed_by", "select reviewed_by from public.listings where id=$1", [LIST1], ADMIN);
await expectOk("admin rejects listing 2 with reason", ADMIN, "update public.listings set status='rejected', rejection_reason='Missing details' where id=$1", [LIST2]);
await expectValue("status history logs insert + approval for listing 1", "select count(*) from public.listing_status_history where listing_id=$1", [LIST1], 2);
await expectRows("anon now sees the approved listing only", "anon", "select * from public.listings", [], 1);
await expectRows("anon sees approved owner's public profile", "anon", "select * from public.public_profiles where id=$1", [OWNER], 1);
await expectRows("anon still cannot see owner2 (only rejected listing)", "anon", "select * from public.public_profiles where id=$1", [OWNER2], 0);
await expectRows("owner reads own listing history", OWNER, "select * from public.listing_status_history", [], 2);
await expectError("owner cannot clear rejection_reason", OWNER2, "update public.listings set rejection_reason=null where id=$1", [LIST2], /Only admins/);
await expectOk("owner2 resubmits rejected listing as pending", OWNER2, "update public.listings set status='pending', description='Now with all the missing details added.' where id=$1", [LIST2]);
await expectError("history cannot be written by users", OWNER, "insert into public.listing_status_history (listing_id,new_status) values ($1,'approved')", [LIST1], /permission denied/);

section("Listings: re-review after edits");
await expectOk("owner edits approved listing title", OWNER, "update public.listings set title='Edited Mess Title' where id=$1", [LIST1]);
await expectValue("edit sends approved listing back to pending", "select status from public.listings where id=$1", [LIST1], "pending");
await expectValue("status history logged the trigger-made change", "select count(*) from public.listing_status_history where listing_id=$1", [LIST1], 3);
await expectRows("anon no longer sees it", "anon", "select * from public.listings", [], 0);
await expectOk("admin re-approves", ADMIN, "update public.listings set status='approved' where id=$1", [LIST1]);
await expectOk("owner archives approved listing", OWNER, "update public.listings set status='archived' where id=$1", [LIST1]);
await expectError("owner cannot go archived -> approved", OWNER, "update public.listings set status='approved' where id=$1", [LIST1], /Only admins/);
await expectOk("owner resubmits archived -> pending", OWNER, "update public.listings set status='pending' where id=$1", [LIST1]);
await expectOk("admin approves again", ADMIN, "update public.listings set status='approved' where id=$1", [LIST1]);
await expectOk("admin features listing", ADMIN, "update public.listings set is_featured=true, featured_until=now()+interval '7 days' where id=$1", [LIST1]);

// ---------- images & storage ----------
section("Listing images & storage");
const goodPath = `${OWNER}/${LIST1}/photo1.webp`;
await expectOk("owner uploads file into own listing folder", OWNER, "insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [goodPath]);
await expectError("owner cannot upload into owner2's folder", OWNER, "insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [`${OWNER2}/${LIST2}/x.webp`], /row-level security/);
await expectError("owner cannot upload under a listing they don't own", OWNER, "insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [`${OWNER}/${LIST2}/x.webp`], /row-level security/);
await expectError("student cannot upload", STUDENT, "insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [`${STUDENT}/${LIST1}/x.webp`], /row-level security/);
await expectRows("anon cannot read/sign an unreferenced uploaded file", "anon", "select * from storage.objects", [], 0);
await expectRows("owner can read own uploaded file", OWNER, "select * from storage.objects", [], 1);
await expectError("image row with wrong path prefix is rejected", OWNER, "insert into public.listing_images (listing_id, storage_path) values ($1, $2)", [LIST1, `${OWNER2}/${LIST1}/evil.webp`], /row-level security/);
await expectOk("owner adds image row to approved listing", OWNER, "insert into public.listing_images (listing_id, storage_path) values ($1, $2)", [LIST1, goodPath]);
await expectValue("adding image sends approved listing back to pending", "select status from public.listings where id=$1", [LIST1], "pending");
await expectRows("anon cannot read/sign image of pending listing", "anon", "select * from storage.objects", [], 0);
await expectRows("anon cannot see image rows of pending listing", "anon", "select * from public.listing_images", [], 0);
await expectOk("admin approves listing with new image", ADMIN, "update public.listings set status='approved' where id=$1", [LIST1]);
await expectRows("anon can read/sign image of approved listing", "anon", "select * from storage.objects", [], 1);
await expectRows("storage UPDATE (overwrite/move) affects nothing", OWNER, "update storage.objects set name=name where bucket_id='listing-images'", [], 0);
await expectOk("owner deletes the file", OWNER, "delete from storage.objects where name=$1", [goodPath]);
await expectError("re-upload to a path an image row still uses is blocked", OWNER, "insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [goodPath], /row-level security/);
await expectValue("listing still approved (no swap happened)", "select status from public.listings where id=$1", [LIST1], "approved");

// ---------- reviews ----------
section("Reviews & ratings");
await expectError("owner cannot review own listing", OWNER, "insert into public.reviews (listing_id, rating) values ($1, 5)", [LIST1], /row-level security/);
await expectError("student cannot review a non-approved listing", STUDENT, "insert into public.reviews (listing_id, rating) values ($1, 5)", [LIST2], /row-level security/);
const rv = await expectOk("student reviews approved listing", STUDENT, "insert into public.reviews (listing_id, rating, comment) values ($1, 4, 'Good mess') returning id", [LIST1]);
const REVIEW = rv?.rows[0]?.id;
await expectError("student cannot review same listing twice", STUDENT, "insert into public.reviews (listing_id, rating) values ($1, 5)", [LIST1], /duplicate key/);
await expectError("rating must be 1-5", STUDENT2, "insert into public.reviews (listing_id, rating) values ($1, 9)", [LIST1], /check constraint/);
await expectOk("student2 reviews too", STUDENT2, "insert into public.reviews (listing_id, rating) values ($1, 2)", [LIST1]);
await expectError("student cannot set user_id on review", STUDENT, "insert into public.reviews (user_id, listing_id, rating) values ($1, $2, 1)", [STUDENT2, LIST1], /permission denied/);
await expectError("student cannot hide own review", STUDENT, "update public.reviews set is_hidden=true where id=$1", [REVIEW], /Only admins/);
await expectRows("student2 cannot edit student's review", STUDENT2, "update public.reviews set rating=1 where id=$1", [REVIEW], 0);
const rating = await asUser("anon", "select average_rating, review_count from public.listing_ratings where listing_id=$1", [LIST1]);
record(rating.rows[0]?.review_count === 2 && Number(rating.rows[0]?.average_rating) === 3, "anon sees average 3.0 from 2 reviews", JSON.stringify(rating.rows));
await expectRows("reviewer's public profile is now visible to anon", "anon", "select * from public.public_profiles where id=$1", [STUDENT], 1);
await expectOk("admin hides student's review", ADMIN, "update public.reviews set is_hidden=true where id=$1", [REVIEW]);
await expectRows("anon no longer sees hidden review", "anon", "select * from public.reviews", [], 1);
await expectRows("author still sees own hidden review", STUDENT, "select * from public.reviews where id=$1", [REVIEW], 1);
await expectRows("hidden reviewer's profile is no longer public", "anon", "select * from public.public_profiles where id=$1", [STUDENT], 0);
await expectError("student cannot unhide own review", STUDENT, "update public.reviews set is_hidden=false where id=$1", [REVIEW], /Only admins/);

// ---------- favorites ----------
section("Favorites");
await expectOk("student favorites approved listing", STUDENT, "insert into public.favorites (listing_id) values ($1)", [LIST1]);
await expectError("student cannot favorite non-approved listing", STUDENT, "insert into public.favorites (listing_id) values ($1)", [LIST2], /row-level security/);
await expectRows("student sees own favorites", STUDENT, "select * from public.favorites", [], 1);
await expectRows("student2 cannot see student's favorites", STUDENT2, "select * from public.favorites", [], 0);
await expectError("anon cannot read favorites", "anon", "select * from public.favorites", [], /permission denied/);

// ---------- reports ----------
section("Reports");
await expectOk("student reports a listing", STUDENT2, "insert into public.reports (listing_id, reason, details) values ($1, 'scam_or_fraud', 'Asked for advance payment')", [LIST1]);
const VISIBLE_REVIEW = (await su("select id from public.reviews where user_id=$1", [STUDENT2])).rows[0].id;
await expectError("report must target exactly one thing", STUDENT, "insert into public.reports (listing_id, review_id, reason) values ($1, $2, 'spam')", [LIST1, VISIBLE_REVIEW], /check constraint/);
await expectOk("student reports a visible review", STUDENT, "insert into public.reports (review_id, reason) values ($1, 'inappropriate')", [VISIBLE_REVIEW]);
await expectError("cannot report a hidden review you can't see", STUDENT2, "insert into public.reports (review_id, reason) values ($1, 'spam')", [REVIEW], /row-level security/);
await expectError("cannot report an invisible (pending) listing", STUDENT2, "insert into public.reports (listing_id, reason) values ($1, 'spam')", [LIST2], /row-level security/);
await expectRows("reporter sees own report", STUDENT2, "select * from public.reports", [], 1);
await expectRows("other users only see their own report", STUDENT, "select * from public.reports where reporter_id <> auth.uid()", [], 0);
await expectRows("listing owner cannot see the report", OWNER, "select * from public.reports", [], 0);
await expectRows("reporter cannot resolve own report", STUDENT2, "update public.reports set status='dismissed'", [], 0);
await expectRows("admin resolves both reports", ADMIN, "update public.reports set status='resolved', resolved_by=auth.uid(), resolved_at=now()", [], 2);

// ---------- admin self-approval ----------
section("Admin self-approval");
await su("update public.profile_private set role='admin' where id=$1", [OWNER2]);   // owner2 promoted later
await expectError("promoted admin cannot approve own listing", OWNER2, "update public.listings set status='approved' where id=$1", [LIST2], /your own listing/);
await expectOk("another admin can approve it", ADMIN, "update public.listings set status='approved' where id=$1", [LIST2]);
await expectError("admin cannot create listings (business owners only)", ADMIN, ...L("admin-listing"), /row-level security/);

// ---------- summary ----------
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log("\nFailures:\n - " + failures.join("\n - ")); process.exit(1); }
