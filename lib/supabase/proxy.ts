import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

/** The only pages a signed-out visitor may open. Everything else needs a user. */
const PUBLIC_PATHS = new Set(["/auth/sign-in", "/auth/sign-up"]);

/** Refreshes the Supabase session cookies on each request and gates the private pages. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        cacheHeaders = headers;
        Object.entries(headers).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // Don't run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();

  const signedIn = Boolean(data?.claims);
  const isPublic = PUBLIC_PATHS.has(request.nextUrl.pathname);
  let target: string | null = null;
  if (!signedIn && !isPublic) target = "/auth/sign-in";
  if (signedIn && isPublic) target = "/today";
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // The redirect must still deliver any refreshed (or cleared) session cookies.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  Object.entries(cacheHeaders).forEach(([key, value]) => redirect.headers.set(key, value));
  return redirect;
}
