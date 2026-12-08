import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreClient from "@/components/ExploreClient";

export const metadata: Metadata = { title: "Explore Listings — CampusKhoj" };

type SearchParams = PageProps<"/explore">["searchParams"];

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// Reads the URL filters (?q=&category=&area=) and hands them to the client filter UI.
async function ExploreResults({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const initial = {
    query: first(params.q),
    category: first(params.category),
    area: first(params.area),
  };
  // key resets the filter state when the URL changes from outside (e.g. footer links)
  return <ExploreClient key={JSON.stringify(initial)} initial={initial} />;
}

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold text-navy">Explore Listings</h1>
      <p className="mt-2 text-slate-600">
        Search and filter student accommodation, tutors and services across Dhaka.
      </p>
      <p className="mt-3 inline-block rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
        All listings are demo data for this MVP — not real businesses.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-slate-500">Loading listings…</p>}>
          <ExploreResults searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
