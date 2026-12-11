import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { isKawadaLivePath } from "@/lib/kawada-live-paths";

// Separate, DB-free NextAuth instance for Proxy only — must never import
// Prisma/bcrypt (lib/auth.ts) here. Turbopack bundles proxy.ts in isolation
// and the generated Prisma client's internal runtime import breaks in that
// bundle. Real tenant-scoped authorization still happens in lib/tenant.ts.
export const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const isLoggedIn = !!req.auth?.user;
  const path = req.nextUrl.pathname;
  const isPublicRoute =
    path === "/login" || path === "/forgot-password" || path === "/reset-password";

  if (!isLoggedIn && !isPublicRoute) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  if (isLoggedIn && isPublicRoute) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }
  if (isLoggedIn && path !== "/" && isKawadaLivePath(path)) {
    const url = req.nextUrl.clone();
    url.pathname = `/api/kawada-live${path}`;
    return NextResponse.rewrite(url);
  }
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|kawada/|kawada-preview/|brand/).*)",
  ],
};
