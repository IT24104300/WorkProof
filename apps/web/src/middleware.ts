import { NextResponse, type NextRequest } from 'next/server';

/** Signed-in areas. Everything else (sign-in pages, legal pages, public links) is open. */
const PROTECTED = ['/app', '/staff', '/portal', '/admin'];

/**
 * Fast first gate: no session cookie means "go and sign in", without calling the
 * API. Layouts still check the session with the API (expired or revoked sessions)
 * and the API checks every request.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isProtected && !request.cookies.has('wp_session')) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api/|_next/static|_next/image|icons|favicon.ico|manifest.webmanifest|sw.js|offline).*)',
  ],
};
