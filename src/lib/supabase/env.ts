// Reads and checks the public Supabase settings.
//
// Only PUBLIC values belong here: the project URL and the publishable/anon key.
// Both are safe in the browser because Row Level Security protects the data.
// NEVER put the service_role / secret key in a NEXT_PUBLIC_ variable.

export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(`[Supabase config] ${message}`);
    this.name = "SupabaseConfigError";
  }
}

/** True if the key looks like a server-only secret (new sb_secret_ keys or legacy service_role JWTs). */
function looksLikeSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      return payload?.role === "service_role";
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Returns the Supabase URL and public key, or throws a clear error.
 * Called when a client is created (not at import time), so the site still
 * builds and runs on demo data before Supabase is configured.
 */
export function getSupabaseEnv(): SupabaseEnv {
  // These must be written out literally so Next.js can inline them into browser code.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const missing = [
    !url && "NEXT_PUBLIC_SUPABASE_URL",
    !anonKey && "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new SupabaseConfigError(
      `Missing ${missing.join(" and ")}. Copy .env.example to .env.local, fill in the values ` +
        "from your Supabase dashboard, then restart `npm run dev`.",
    );
  }

  try {
    const parsed = new URL(url!);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("not https");
    }
  } catch {
    throw new SupabaseConfigError(
      `NEXT_PUBLIC_SUPABASE_URL is not a valid URL (got "${url}"). It should look like https://<project-ref>.supabase.co`,
    );
  }

  if (looksLikeSecretKey(anonKey!)) {
    throw new SupabaseConfigError(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY contains a SECRET / service_role key. That key bypasses all " +
        "security and must never be public. Use the publishable (or anon) key instead, and rotate " +
        "the secret key in the Supabase dashboard if it was exposed.",
    );
  }

  return { url: url!, anonKey: anonKey! };
}
