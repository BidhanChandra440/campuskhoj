import Link from "next/link";

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="CampusKhoj home">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">
        C
      </span>
      <span className={`text-xl font-bold tracking-tight ${light ? "text-white" : "text-navy"}`}>
        Campus<span className="text-brand">Khoj</span>
      </span>
    </Link>
  );
}
