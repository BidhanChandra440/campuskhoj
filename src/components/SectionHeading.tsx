import Link from "next/link";

interface Props {
  title: string;
  subtitle?: string;
  linkHref?: string;
  linkLabel?: string;
}

export default function SectionHeading({ title, subtitle, linkHref, linkLabel }: Props) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
      </div>
      {linkHref && (
        <Link href={linkHref} className="text-sm font-semibold text-brand hover:text-brand-dark">
          {linkLabel ?? "View all"} →
        </Link>
      )}
    </div>
  );
}
