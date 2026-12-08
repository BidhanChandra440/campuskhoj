# CampusKhoj

**Campus-er Proyojon, Ek Jaygay.** A student services directory for university students in Dhaka.

> MVP: every listing is **demo data** (`src/data/listings.ts`). None of them are real businesses or contacts.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Structure

```
src/
  app/            Pages: / (home), /explore, /add-listing, /login (placeholders)
  components/     Reusable UI (Navbar, Footer, ListingCard, ExploreClient, ...)
  data/           Demo categories, areas and listings (to be replaced by Supabase)
  lib/listings.ts Filtering and sorting helpers
  types/          Shared TypeScript types
```

## Roadmap (not built yet)
Supabase auth, student and business accounts, listing submission with admin approval,
images, reviews and ratings, WhatsApp contact, paid featured listings, premium subscriptions.
