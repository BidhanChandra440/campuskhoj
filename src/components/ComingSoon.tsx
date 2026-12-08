import Link from "next/link";

export default function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-5xl" aria-hidden>🚧</p>
      <h1 className="mt-4 text-3xl font-bold text-navy">{title}</h1>
      <p className="mt-3 text-slate-600">{text}</p>
      <Link
        href="/explore"
        className="mt-8 inline-block rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark"
      >
        Explore listings
      </Link>
    </section>
  );
}
