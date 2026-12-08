const STEPS = [
  { icon: "🔍", title: "Search", text: "Type what you need — mess, tutor, printing — and pick your area." },
  { icon: "🧭", title: "Compare", text: "Browse listings by category and location, and check prices at a glance." },
  { icon: "🤝", title: "Connect", text: "Contact the owner or provider directly. No middleman fees." },
];

export default function HowItWorks() {
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      {STEPS.map((s, i) => (
        <div key={s.title} className="rounded-2xl bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-navy text-2xl">
            {s.icon}
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-brand">Step {i + 1}</p>
          <h3 className="mt-1 text-lg font-semibold text-navy">{s.title}</h3>
          <p className="mt-2 text-sm text-slate-600">{s.text}</p>
        </div>
      ))}
    </div>
  );
}
