import createMiddleware from 'next-intl/middleware';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { routing, localeForCountry, locales } from './i18n/routing';

const LOCALE_COOKIE = 'NEXT_LOCALE';

function stripLocalePrefix(pathname: string): string {
  const seg = pathname.split('/')[1];
  if ((locales as readonly string[]).includes(seg)) {
    return pathname.slice(seg.length + 1) || '/';
  }
  return pathname;
}

export async function middleware(request: NextRequest) {
  // First-time visitor with no saved language preference: default to the
  // language of their country (from Vercel's real edge geo header), not
  // just the English fallback. A returning visitor's cookie always wins.
  let effectiveRouting = routing;
  if (!request.cookies.has(LOCALE_COOKIE)) {
    const country = request.headers.get('x-vercel-ip-country');
    const detected = localeForCountry(country);
    if (detected) effectiveRouting = { ...routing, defaultLocale: detected };
  }

  const intlMiddleware = createMiddleware(effectiveRouting);
  const response = intlMiddleware(request);

  // A locale-prefix redirect: let the browser follow it, then re-run.
  if (response.status >= 300 && response.status < 400) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return response;

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Refresh the session (required for Server Components to see it).
  const { data: { user } } = await supabase.auth.getUser();

  const barePath = stripLocalePrefix(request.nextUrl.pathname);
  if (!user && barePath.startsWith('/dashboard')) {
    const redirectUrl = request.nextUrl.clone();
    const localePrefix = request.nextUrl.pathname.slice(
      0,
      request.nextUrl.pathname.length - barePath.length,
    );
    redirectUrl.pathname = `${localePrefix}/login`;
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
