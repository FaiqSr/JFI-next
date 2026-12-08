import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "@/lib/auth/cookies";
import { verifyAccessToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { ADMIN_ROLE_NAME, PERMISSIONS } from "@/lib/constants";

function hasPermission(permissions: string[], roleName: string, code: string): boolean {
  return roleName === ADMIN_ROLE_NAME || permissions.includes("*") || permissions.includes(code);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

  const accessPayload = accessToken ? verifyAccessToken(accessToken) : null;
  const refreshPayload = !accessPayload && refreshToken ? verifyRefreshToken(refreshToken) : null;
  const isAuthenticated = Boolean(accessPayload || refreshPayload);

  if (pathname.startsWith("/dashboard") || pathname.startsWith("/entry")) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/login" && accessPayload) {
    if (hasPermission(accessPayload.permissions, accessPayload.role_name, PERMISSIONS.DASHBOARD_ACCESS)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    if (
      hasPermission(
        accessPayload.permissions,
        accessPayload.role_name,
        PERMISSIONS.PRODUCTION_ENTRY_ACCESS,
      )
    ) {
      return NextResponse.redirect(new URL("/entry", request.url));
    }
  }

  if (pathname === "/" && !isAuthenticated) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/dashboard/:path*", "/entry/:path*"],
};
