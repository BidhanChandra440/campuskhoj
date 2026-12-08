"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LISTINGS } from "@/data/listings";
import { AREAS, CATEGORIES } from "@/data/categories";
import { filterListings, type ListingFilters } from "@/lib/listings";
import ListingGrid from "./ListingGrid";

export default function ExploreClient({ initial }: { initial: Required<ListingFilters> }) {
  const router = useRouter();
  const [query, setQuery] = useState(initial.query);
  const [category, setCategory] = useState(initial.category);
  const [area, setArea] = useState(initial.area);

  const results = useMemo(
    () => filterListings(LISTINGS, { query, category, area }),
    [query, category, area],
  );

  const hasFilters = Boolean(query || category || area);

  function syncUrl(next: Required<ListingFilters>) {
    const params = new URLSearchParams();
    if (next.query) params.set("q", next.query);
    if (next.category) params.set("category", next.category);
    if (next.area) params.set("area", next.area);
    const qs = params.toString();
    router.replace(qs ? `/explore?${qs}` : "/explore", { scroll: false });
  }

  function update(patch: Partial<Required<ListingFilters>>) {
    const next = { query, category, area, ...patch };
    setQuery(next.query);
    setCategory(next.category);
    setArea(next.area);
    syncUrl(next);
  }

  function clearFilters() {
    update({ query: "", category: "", area: "" });
  }

  const selectClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-700 outline-none focus:border-brand";

  return (
    <div>
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[1fr_200px_200px_auto]">
        <input
          type="search"
          aria-label="Search by listing name"
          value={query}
          onChange={(e) => update({ query: e.target.value })}
          placeholder="Search by listing name..."
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-brand"
        />
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => update({ category: e.target.value })}
          className={selectClass}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter by area"
          value={area}
          onChange={(e) => update({ area: e.target.value })}
          className={selectClass}
        >
          <option value="">All Dhaka areas</option>
          {AREAS.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={clearFilters}
          disabled={!hasFilters}
          className="rounded-xl border border-navy px-5 py-3 font-semibold text-navy hover:bg-navy hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-navy"
        >
          Clear filters
        </button>
      </div>

      <p className="mt-6 text-sm text-slate-600" aria-live="polite">
        Showing <strong className="text-navy">{results.length}</strong> of {LISTINGS.length} listings
      </p>

      <div className="mt-4">
        {results.length > 0 ? (
          <ListingGrid listings={results} />
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <p className="text-4xl" aria-hidden>🔎</p>
            <h3 className="mt-3 text-lg font-semibold text-navy">No listings found</h3>
            <p className="mt-1 text-slate-600">
              Try a different keyword, another area, or clear the filters to see everything.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-lg bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-dark"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
