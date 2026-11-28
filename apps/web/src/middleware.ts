import { NextResponse, type NextRequest } from 'next/server';

/**
 * Phase 0: pass-through.
 * F1 adds the auth redirect (no session -> /login) and surface routing
 * (staff -> /staff, company users -> /app, customers -> /portal).
 */
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icons|favicon.ico|manifest.webmanifest|sw.js).*)'],
};
