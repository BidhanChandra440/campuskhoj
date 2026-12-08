// Supabase client for Client Components (runs in the browser).
//
// Usage (inside a "use client" component):
//   const supabase = createClient();
//
// Uses only the public URL + publishable/anon key. Access is controlled by
// Row Level Security in the database (see supabase/README.md).
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}
