import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["email", "recovery", "signup"];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // Solo rutas internas: evita redirecciones abiertas (`//evil.com`, `/\evil.com`, `/%09/evil.com`).
  const next = safeNext(
    searchParams.get("next") ?? "/",
    request.nextUrl.origin,
  );

  // El proveedor OAuth (o el usuario al cancelar) devuelve `error`/`error_description`.
  if (searchParams.has("error") || searchParams.has("error_description")) {
    redirect("/auth?error=oauth");
  }

  const code = searchParams.get("code");

  const supabase = await createClient();
  if (code) {
    // PKCE (plantillas por defecto, sin SMTP propio).
    // shortcut: el verificador vive en una cookie, así que solo canjea en el mismo navegador que pidió el correo; con SMTP propio usar plantillas token_hash.
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) redirect(next);
  } else if (tokenHash && type && TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) redirect(next);
  }

  redirect("/auth?error=enlace");
}
