import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let client: SupabaseClient | undefined;

/**
 * Database client for Server Components, Server Actions and Route Handlers only.
 * Uses the secret key, so it must never be imported into a Client Component
 * ("server-only" makes the build fail if it is).
 */
export function db(): SupabaseClient {
  if (!client) {
    const { url, key } = supabaseEnv();
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  }
  return client;
}
