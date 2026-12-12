import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TIPOS_OTP: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/**
 * Canjea el enlace del correo (recuperación de contraseña, invitación, etc.)
 * por una sesión y redirige a la pantalla indicada en `next`.
 *
 * Supabase puede llegar con `code` (flujo PKCE) o con `token_hash` + `type`
 * (plantillas de correo con `{{ .TokenHash }}`). Se soportan ambos.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = url.searchParams.get("type") as EmailOtpType | null;
  const next = destinoSeguro(url.searchParams.get("next"));

  if (url.searchParams.get("error")) {
    return NextResponse.redirect(
      new URL("/login?error=enlace-invalido", url.origin)
    );
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  if (tokenHash && tipo && TIPOS_OTP.includes(tipo)) {
    const { error } = await supabase.auth.verifyOtp({
      type: tipo,
      token_hash: tokenHash,
    });

    if (!error) {
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=enlace-invalido", url.origin)
  );
}

/** Solo acepta rutas internas (evita redirecciones abiertas). */
function destinoSeguro(next: string | null) {
  if (!next) return "/panel";

  const limpio = next.trim();

  if (!limpio.startsWith("/")) return "/panel";
  if (limpio.startsWith("//") || limpio.includes("\\")) return "/panel";
  if (limpio.includes("..")) return "/panel";

  return limpio;
}
