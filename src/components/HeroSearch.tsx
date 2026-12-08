"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AREAS } from "@/data/categories";

// Homepage search: sends the user to /explore with the chosen filters in the URL.
export default function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (area) params.set("area", area);
    const qs = params.toString();
    router.push(qs ? `/explore?${qs}` : "/explore");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl sm:flex-row"
    >
      <label className="sr-only" htmlFor="hero-q">Search</label>
      <input
        id="hero-q"
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search mess, hostel, tutor, printing..."
        className="min-w-0 flex-1 rounded-xl px-4 py-3 text-slate-900 outline-none placeholder:text-slate-400 focus:bg-slate-50"
      />
      <label className="sr-only" htmlFor="hero-area">Area</label>
      <select
        id="hero-area"
        value={area}
        onChange={(e) => setArea(e.target.value)}
        className="rounded-xl border border-slate-200 px-4 py-3 text-slate-700 outline-none sm:w-48 sm:border-0 sm:border-l sm:rounded-none"
      >
        <option value="">All Dhaka areas</option>
        {AREAS.map((a) => (
          <option key={a} value={a}>{a}</option>
        ))}
      </select>
      <button
        type="submit"
        className="rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark"
      >
        Search
      </button>
    </form>
  );
}
