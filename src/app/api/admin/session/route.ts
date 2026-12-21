import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-auth';

function hasSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && url.startsWith('http'));
}

export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };

  if (hasSupabaseEnv()) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {
            // Solo lectura en endpoint de verificación
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      return NextResponse.json(
        { authenticated: true, email: user.email ?? null },
        { headers }
      );
    }
  }

  const session = await verifyAdminSessionToken(
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value
  );

  if (session) {
    return NextResponse.json(
      { authenticated: true, email: session.email },
      { headers }
    );
  }

  return NextResponse.json(
    { authenticated: false, email: null },
    { headers }
  );
}
