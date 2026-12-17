import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

// The only pages a signed-out visitor may open are these. Everything else needs a user.

/** A signed-in visitor is sent on to Today. */
const SIGNED_OUT_PATHS = new Set(["/auth/sign-in", "/auth/sign-up"]);

/** Open either way: the reset link arrives signed out, and using it signs the visitor in. */
const PASSWORD_RESET_PATHS = new Set(["/auth/forgot-password", "/auth/reset-password"]);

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
  const { pathname } = request.nextUrl;
  const signedOutOnly = SIGNED_OUT_PATHS.has(pathname);
  const isPublic = signedOutOnly || PASSWORD_RESET_PATHS.has(pathname);
  let target: string | null = null;
  if (!signedIn && !isPublic) target = "/auth/sign-in";
  if (signedIn && signedOutOnly) target = "/today";
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // The redirect must still deliver any refreshed (or cleared) session cookies.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  Object.entries(cacheHeaders).forEach(([key, value]) => redirect.headers.set(key, value));
  return redirect;
}
