import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { destinoSeguro } from "@/lib/rutas";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión | Gestión de Laboratorios",
};

// Lee searchParams (aviso de cuenta inactiva) en cada request; se permite
// bloquear el prerender.
export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    inactivo?: string;
    restablecida?: string;
    error?: string;
    next?: string;
  }>;
}) {
  const params = await searchParams;
  const next = destinoSeguro(params.next);

  const avisoInicial = params.error
    ? {
        tipo: "error" as const,
        texto:
          "El enlace no es válido o ya expiró. Solicita uno nuevo desde «¿Olvidaste tu contraseña?».",
      }
    : params.restablecida
      ? {
          tipo: "info" as const,
          texto:
            "Tu contraseña se actualizó. Inicia sesión con tu nueva contraseña.",
        }
      : params.inactivo
        ? {
            tipo: "info" as const,
            texto:
              "Tu cuenta no está activa o no tiene perfil. Contacta al administrador.",
          }
        : undefined;

  return (
    <AuthShell>
      <LoginForm avisoInicial={avisoInicial} next={next} />
    </AuthShell>
  );
}
