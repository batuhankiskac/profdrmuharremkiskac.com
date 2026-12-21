import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export function proxy(request: NextRequest) {
  // A submission must reach its server action, which checks the session itself
  // and reports the error; a redirect here would discard the typed text.
  if (request.method === "POST" && request.headers.has("next-action")) {
    return NextResponse.next();
  }

  // Bu yalnız erken yönlendirme optimizasyonudur; gerçek doğrulama admin
  // layout'unda Firebase Admin ile yapılır.
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME);
  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
