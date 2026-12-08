import type { Listing } from "@/types/listing";
import { getCategory, SUBCATEGORY_ICONS } from "@/data/categories";
import { formatPrice } from "@/lib/listings";
import ContactButton from "./ContactButton";

const PLACEHOLDER_BG: Record<string, string> = {
  accommodation: "from-navy to-navy-light",
  tutors: "from-brand-dark to-brand",
  "student-services": "from-slate-700 to-navy",
};

export default function ListingCard({ listing }: { listing: Listing }) {
  const category = getCategory(listing.category);
  const price = formatPrice(listing);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      {/* Image placeholder — replace with real listing images later */}
      <div
        className={`relative flex h-36 items-center justify-center bg-gradient-to-br ${PLACEHOLDER_BG[listing.category]}`}
      >
        <span className="text-5xl" aria-hidden>
          {SUBCATEGORY_ICONS[listing.subcategory] ?? category?.icon}
        </span>
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-navy">
          {listing.subcategory}
        </span>
        {listing.featured && (
          <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-semibold text-navy">
            ★ Featured
          </span>
        )}
        <span className="absolute bottom-2 right-3 rounded bg-black/30 px-1.5 text-[10px] font-medium uppercase tracking-wide text-white">
          Demo
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-brand">{category?.name}</p>
        <h3 className="mt-1 font-semibold leading-snug text-navy">{listing.title}</h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
          <span aria-hidden>📍</span> {listing.area}, Dhaka
        </p>
        <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">{listing.description}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-lg font-bold text-navy">
            {price ?? <span className="text-sm font-medium text-slate-500">Price on request</span>}
          </p>
        </div>
        <div className="mt-3">
          <ContactButton />
        </div>
      </div>
    </article>
  );
}
