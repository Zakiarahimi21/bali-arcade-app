import { NextResponse } from "next/server";
import { cookieName } from "./lib/auth/config";

const PROTECTED = ["/admin", "/dashboard", "/account"];

// Runs before every page request:
//  1. builds a per-request Content-Security-Policy with a random nonce, so
//     only scripts we render are allowed to run (strong XSS defence);
//  2. sends signed-out visitors away from private areas. This is only a fast
//     first check - the pages and API routes verify the session and role
//     themselves, so a forged cookie gets nothing.
export function middleware(request) {
  const { pathname } = request.nextUrl;

  if (
    PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) &&
    !request.cookies.has(cookieName())
  ) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used by React and Leaflet.
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://unpkg.com",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    dev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|icons/|first_floor.png).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
