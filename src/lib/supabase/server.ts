// Supabase client for Server Components, Server Actions and Route Handlers.
//
// Usage:
//   const supabase = await createClient();
//
// Create a NEW client for every request (never share one between requests).
// It acts as the logged-in visitor (via their auth cookies), so Row Level
// Security applies. This file must never use the service_role / secret key.
// It imports next/headers, so Next.js refuses to bundle it into browser code.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

export async function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore once session-refresh middleware is added (a later phase).
        }
      },
    },
  });
}
