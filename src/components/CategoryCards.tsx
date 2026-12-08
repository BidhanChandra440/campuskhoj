import Link from "next/link";
import { CATEGORIES } from "@/data/categories";

export default function CategoryCards() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {CATEGORIES.map((c) => (
        <Link
          key={c.id}
          href={`/explore?category=${c.id}`}
          className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-brand hover:shadow-md"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand/10 text-3xl">
            {c.icon}
          </div>
          <h3 className="mt-4 text-xl font-semibold text-navy">{c.name}</h3>
          <p className="font-bangla text-sm text-slate-500">{c.nameBn}</p>
          <p className="mt-2 text-sm text-slate-600">{c.description}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {c.subcategories.map((s) => (
              <li key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                {s}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm font-semibold text-brand group-hover:text-brand-dark">
            Browse {c.name} →
          </p>
        </Link>
      ))}
    </div>
  );
}
