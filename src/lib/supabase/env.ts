import "server-only";

// Server-only settings. Neither value is prefixed NEXT_PUBLIC_, so Next.js never
// sends them to the browser. The secret key must stay out of git and client code.
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY (see README).");
  }
  return { url, key };
}
