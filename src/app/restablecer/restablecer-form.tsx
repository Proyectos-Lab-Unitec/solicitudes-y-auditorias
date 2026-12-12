"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiLoader } from "react-icons/fi";
import { CLASE_INPUT } from "@/lib/estilos";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";
import { conTimeout } from "@/lib/tiempo";

export function RestablecerForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  // Limpia de la barra de direcciones el token de recuperación ya consumido.
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(null, "", "/restablecer");
    }
  }, []);

  async function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cargando) return;

    setError("");

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (password !== confirmar) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setCargando(true);

    try {
      if (!supabaseConfigurado()) {
        throw new Error(
          "Falta configurar Supabase. Revisa las variables de entorno."
        );
      }

      const supabase = createClient();

      const { error: actualizarError } = await conTimeout(
        supabase.auth.updateUser({ password })
      );

      if (actualizarError) {
        throw actualizarError;
      }

      // Cierra la sesión de recuperación (y las demás) para que la persona
      // inicie sesión de nuevo con la contraseña recién creada.
      await conTimeout(supabase.auth.signOut(), 5_000).catch(() => {});

      setPassword("");
      setConfirmar("");

      router.push("/login?restablecida=1");
      router.refresh();
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la contraseña. Intenta de nuevo.";

      setError(
        mensaje.toLowerCase().includes("session")
          ? "El enlace expiró o ya fue usado. Solicita uno nuevo."
          : mensaje
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-texto">
          Nueva contraseña
        </h2>
        <p className="mt-1 text-sm text-tenue">
          Crea una contraseña nueva para tu cuenta institucional.
        </p>
      </div>

      <form onSubmit={guardar} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Contraseña nueva
          </span>
          <div className="relative">
            <input
              type={verPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              disabled={cargando}
              className={`${CLASE_INPUT} pr-20`}
            />
            <button
              type="button"
              onClick={() => setVerPassword((valor) => !valor)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-acento transition hover:text-superficie-azul"
            >
              {verPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Confirmar contraseña
          </span>
          <input
            type={verPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
            placeholder="Repite la contraseña"
            disabled={cargando}
            className={CLASE_INPUT}
          />
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            <p>{error}</p>
            {error.includes("expiró") && (
              <Link
                href="/recuperar"
                className="mt-1 inline-block font-semibold text-acento hover:text-superficie-azul"
              >
                Solicitar un enlace nuevo
              </Link>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={cargando}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-superficie-azul py-3 text-base font-semibold text-white transition-colors hover:bg-acento disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cargando && <FiLoader className="size-5 animate-spin" />}
          {cargando ? "Guardando contraseña…" : "Guardar contraseña"}
        </button>
      </form>

      <p className="text-center text-sm text-tenue">
        <Link
          href="/login"
          className="font-semibold text-acento transition hover:text-superficie-azul"
        >
          Volver al inicio de sesión
        </Link>
      </p>
    </div>
  );
}
