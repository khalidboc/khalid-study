import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "@/lib/env";

// Server-side client acting AS the signed-in student (their JWT), so Postgres RLS always applies.
// The service-role key is deliberately not used here.
export async function createClient() {
  // Read cookies first: this marks the page as request-time (dynamic) so it is never prerendered at build.
  const store = await cookies();
  const { url, anonKey } = getSupabaseEnv();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookie writes are ignored; the proxy refreshes sessions.
        }
      },
    },
  });
}
