import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isLogin = path.startsWith('/login');
  const isApi = path.startsWith('/api');

  /* Développement : NEXT_PUBLIC_CRM_SKIP_AUTH=true dans .env.local — accès sans login.
     Ne jamais activer en production. */
  const skipAuth = process.env.NEXT_PUBLIC_CRM_SKIP_AUTH === 'true';

  /* Les routes /api ne sont pas redirigées (clé API, 401 géré dans la route) mais passent quand même
     dans le middleware pour rafraîchir la session Supabase — nécessaire pour /api/laveries/sync. */
  if (isApi) {
    return response;
  }

  if (!skipAuth && !user && !isLogin) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (user && isLogin) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
