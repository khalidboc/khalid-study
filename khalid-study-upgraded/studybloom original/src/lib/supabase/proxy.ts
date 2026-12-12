import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/env";

const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

/**
 * Refreshes the Supabase session cookie on every request and applies coarse route protection.
 * This is a convenience layer only: every query is still authorised by Postgres RLS.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  if (!hasSupabaseEnv()) {
    return new NextResponse(
      "StudyBloom is not configured yet: copy .env.example to .env.local and add your Supabase URL and anon key.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  const { url, anonKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser() asks the Auth server to validate the token (safer than trusting the cookie alone).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const redirectTo = (pathname: string, search = "") => {
    const target = request.nextUrl.clone();
    target.pathname = pathname;
    target.search = search;
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed session cookies on the redirect response.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (path === "/") return redirectTo(user ? "/dashboard" : "/login");

  const isAuthPage = AUTH_PAGES.includes(path);
  if (user && isAuthPage) return redirectTo("/dashboard");

  const isOpen = isAuthPage || path.startsWith("/auth/");
  if (!user && !isOpen) {
    const next = path + request.nextUrl.search;
    return redirectTo("/login", `?next=${encodeURIComponent(next)}`);
  }

  return response;
}
