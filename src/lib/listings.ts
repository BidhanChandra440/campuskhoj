import { LISTINGS } from "@/data/listings";
import type { Listing } from "@/types/listing";

export interface ListingFilters {
  query?: string;
  category?: string;
  area?: string;
}

/**
 * Filter listings by search text, category and area.
 * Empty filters are ignored. Pure function so it is easy to test
 * and easy to swap for a Supabase query later.
 */
export function filterListings(
  listings: Listing[],
  { query = "", category = "", area = "" }: ListingFilters,
): Listing[] {
  const q = query.trim().toLowerCase();
  return listings.filter((l) => {
    if (category && l.category !== category) return false;
    if (area && l.area !== area) return false;
    if (q) {
      const haystack = `${l.title} ${l.subcategory}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getFeaturedListings(limit = 6): Listing[] {
  return LISTINGS.filter((l) => l.featured).slice(0, limit);
}

export function getLatestListings(limit = 6): Listing[] {
  return [...LISTINGS]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function formatPrice(listing: Listing): string | null {
  if (listing.price === undefined) return null;
  return `৳${listing.price.toLocaleString("en-US")}${listing.priceUnit ?? ""}`;
}
