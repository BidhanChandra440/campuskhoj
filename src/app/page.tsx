import Link from "next/link";
import HeroSearch from "@/components/HeroSearch";
import CategoryCards from "@/components/CategoryCards";
import ListingGrid from "@/components/ListingGrid";
import SectionHeading from "@/components/SectionHeading";
import HowItWorks from "@/components/HowItWorks";
import { AREAS } from "@/data/categories";
import { getFeaturedListings, getLatestListings } from "@/lib/listings";

export default function HomePage() {
  const featured = getFeaturedListings(6);
  const latest = getLatestListings(6);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
          <p className="inline-block rounded-full bg-white/10 px-4 py-1 text-sm text-emerald-200">
            Campus-er Proyojon, Ek Jaygay
          </p>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
            Find Everything You Need for <span className="text-brand">Campus Life</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
            Student mess, hostels, tutors, printing, internet and more — near your university in
            Dhaka, all in one place.
          </p>
          <div className="mx-auto mt-10 max-w-3xl">
            <HeroSearch />
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {AREAS.map((a) => (
              <Link
                key={a}
                href={`/explore?area=${a}`}
                className="rounded-full border border-white/20 px-3 py-1 text-sm text-slate-200 hover:border-brand hover:text-white"
              >
                {a}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <SectionHeading
          title="Browse by Category"
          subtitle="Everything a Dhaka university student needs, organised in three simple groups."
        />
        <CategoryCards />
      </section>

      {/* Featured */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <SectionHeading
            title="Featured Listings"
            subtitle="Hand-picked places and services (demo data)."
            linkHref="/explore"
            linkLabel="Explore all"
          />
          <ListingGrid listings={featured} />
        </div>
      </section>

      {/* Latest */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <SectionHeading
          title="Latest Listings"
          subtitle="Recently added across Dhaka (demo data)."
          linkHref="/explore"
          linkLabel="See more"
        />
        <ListingGrid listings={latest} />
      </section>

      {/* How it works */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold text-navy sm:text-3xl">How It Works</h2>
            <p className="mt-2 text-slate-600">Three steps to sort out campus life.</p>
          </div>
          <HowItWorks />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-navy to-navy-light px-8 py-12 text-center md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Have a mess seat, room or service for students?
            </h2>
            <p className="mt-2 text-slate-300">
              List it on CampusKhoj and reach thousands of university students in Dhaka.
            </p>
          </div>
          <Link
            href="/add-listing"
            className="shrink-0 rounded-xl bg-brand px-8 py-4 font-semibold text-white hover:bg-brand-dark"
          >
            Add Your Listing
          </Link>
        </div>
      </section>
    </>
  );
}
