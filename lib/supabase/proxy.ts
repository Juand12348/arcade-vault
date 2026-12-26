import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Refresca la sesión, exige cuenta para jugar y saca de `/auth` a quien ya la tiene. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // No poner código entre createServerClient y getClaims: refresca el token.
  const { data } = await supabase.auth.getClaims();

  // Solo la página `/auth` exacta: `/auth/confirm`, `/auth/olvide` y
  // `/auth/restablecer` deben seguir accesibles (recuperación con sesión).
  const { pathname } = request.nextUrl;
  // La redirección conserva las cookies que Supabase haya refrescado.
  const redirectTo = (url: URL) => {
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (data?.claims && pathname === "/auth") {
    return redirectTo(new URL("/", request.url));
  }
  if (!data?.claims && /^\/juegos\/[^/]+\/jugar\/?$/.test(pathname)) {
    const login = new URL("/auth", request.url);
    login.searchParams.set("next", pathname);
    return redirectTo(login);
  }

  return response;
}
