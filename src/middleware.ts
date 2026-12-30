import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-auth';

function hasSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && url.startsWith('http'));
}

function sameOriginRedirect(
  request: NextRequest,
  pathWithQuery: string,
  sourceResponse?: NextResponse
): NextResponse {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto =
    request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    request.nextUrl.protocol.replace(/:$/, '') ||
    'http';
  const origin = host ? `${proto}://${host}` : request.nextUrl.origin;
  const target = new URL(pathWithQuery, origin);

  const redirect = NextResponse.redirect(target, 307);
  if (sourceResponse) {
    sourceResponse.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie);
    });
  }
  return redirect;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith('/admin')) {
    return NextResponse.next();
  }

  const isLoginRoute = pathname.startsWith('/admin/login');
  const localSession = await verifyAdminSessionToken(
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value
  );

  if (hasSupabaseEnv()) {
    let response = NextResponse.next({ request });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(
            cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>
          ) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2])
            );
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const isAuthed = Boolean(user || localSession);

    if (isLoginRoute) {
      if (isAuthed) {
        return sameOriginRedirect(request, '/admin', response);
      }
      return response;
    }

    if (!isAuthed) {
      return sameOriginRedirect(
        request,
        `/admin/login?next=${encodeURIComponent(pathname)}`,
        response
      );
    }

    return response;
  }

  if (isLoginRoute) {
    if (localSession) {
      return sameOriginRedirect(request, '/admin');
    }
    return NextResponse.next();
  }

  if (!localSession) {
    return sameOriginRedirect(
      request,
      `/admin/login?next=${encodeURIComponent(pathname)}`
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
