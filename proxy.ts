import { NextRequest, NextResponse } from "next/server";
import {
  AGE_COOKIE_NAME,
  isAgeGateExemptPath,
  isCrawlerUserAgent,
  isValidAgeGateToken,
} from "@/lib/age-gate";

// ──────────────────────────────────────────────
// Next.js 16 Route Protection — proxy.ts
// Network Edge/Node Boundary Router
// ──────────────────────────────────────────────

// Routes that require authentication
const protectedRoutes = ["/saved"];

// Routes strictly for non-logged-in users
const authRoutes = ["/sign-in", "/sign-up"];

// Admin routes (require login and admin role check)
const adminRoutes = ["/admin"];

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;

  // 0. Server-side 18+ age-gate enforcement on all non-exempt pages for human visitors
  const ua = req.headers.get("user-agent") || "";
  if (!isAgeGateExemptPath(path) && !isCrawlerUserAgent(ua)) {
    const ageCookie = req.cookies.get(AGE_COOKIE_NAME)?.value;
    let verified = false;
    try {
      verified = isValidAgeGateToken(ageCookie);
    } catch {
      // Fail closed if signing secret is missing or token check throws
      verified = false;
    }

    if (!verified) {
      const gateUrl = new URL("/age-verification", req.nextUrl);
      const nextTarget = `${path}${req.nextUrl.search}`;
      if (nextTarget && nextTarget !== "/") {
        gateUrl.searchParams.set("next", nextTarget);
      }
      return NextResponse.redirect(gateUrl);
    }
  }

  // Evaluate route types
  const isProtected = protectedRoutes.some((r) => path.startsWith(r));
  const isAuthRoute = authRoutes.some((r) => path.startsWith(r));
  const isAdminRoute = adminRoutes.some((r) => path.startsWith(r));

  // Better-Auth session token cookie
  const sessionToken =
    req.cookies.get("better-auth.session_token")?.value ||
    req.cookies.get("__Secure-better-auth.session_token")?.value;

  const isAuthenticated = Boolean(sessionToken);

  // 1. Protected routes → redirect to /sign-in if not authenticated
  if (isProtected && !isAuthenticated) {
    const signInUrl = new URL("/sign-in", req.nextUrl);
    signInUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(signInUrl);
  }

  // 2. Admin routes → redirect to /sign-in if not authenticated
  if (isAdminRoute && !isAuthenticated) {
    const signInUrl = new URL("/sign-in", req.nextUrl);
    signInUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(signInUrl);
  }

  // 3. Auth routes → redirect to home if already logged in
  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  return NextResponse.next();
}

// Run proxy on all pages except static assets, media files, and API endpoints
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|mp4|webm)$).*)",
  ],
};
