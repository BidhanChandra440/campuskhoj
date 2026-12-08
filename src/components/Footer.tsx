import Link from "next/link";
import Logo from "./Logo";
import { CATEGORIES } from "@/data/categories";

export default function Footer() {
  return (
    <footer className="bg-navy text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-3 text-sm">Campus-er Proyojon, Ek Jaygay.</p>
          <p className="mt-1 font-bangla text-sm">ক্যাম্পাসের প্রয়োজন, এক জায়গায়।</p>
        </div>
        <div>
          <h3 className="font-semibold text-white">Categories</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.id}>
                <Link href={`/explore?category=${c.id}`} className="hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-white">CampusKhoj</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/explore" className="hover:text-white">Explore listings</Link></li>
            <li><Link href="/add-listing" className="hover:text-white">Add a listing</Link></li>
            <li><Link href="/login" className="hover:text-white">Login</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-white">Note</h3>
          <p className="mt-3 text-sm">
            This is an early MVP. All listings and contact details shown are demo data, not real
            businesses.
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">
        © 2026 CampusKhoj · Dhaka, Bangladesh
      </div>
    </footer>
  );
}
