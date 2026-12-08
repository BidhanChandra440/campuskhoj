"use client";

import { useState } from "react";

// Demo only. Later: open WhatsApp / show the owner's verified phone number.
export default function ContactButton() {
  const [shown, setShown] = useState(false);
  return shown ? (
    <p className="rounded-lg bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
      Demo listing — contact details are not available yet.
    </p>
  ) : (
    <button
      type="button"
      onClick={() => setShown(true)}
      className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
    >
      Contact
    </button>
  );
}
