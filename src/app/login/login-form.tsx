"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiLoader } from "react-icons/fi";
import { CLASE_INPUT } from "@/lib/estilos";
import { puedeVerRuta } from "@/lib/rutas";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";
import { conTimeout } from "@/lib/tiempo";
import type { Rol } from "@/lib/types";

type Aviso = { texto: string; tipo: "info" | "error" };

const CLASE_AVISO: Record<Aviso["tipo"], string> = {
  error:
    "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700",
  info: "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800",
};

const MENSAJES_ERROR: Array<[fragmento: string, mensaje: string]> = [
  ["Invalid login credentials", "Correo o contraseña incorrectos."],
];

export function LoginForm({
  avisoInicial,
  next = "/panel",
}: {
  avisoInicial?: Aviso;
  next?: string;
}) {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  async function iniciarSesion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cargando) return;

    setCargando(true);
    setError("");
    let redirigiendo = false;

    try {
      if (!supabaseConfigurado()) {
        throw new Error(
          "Falta configurar Supabase. Revisa las variables de entorno."
        );
      }

      const supabase = createClient();

      const { data: sesion, error: loginError } = await conTimeout(
        supabase.auth.signInWithPassword({
          email: correo.trim().toLowerCase(),
          password,
        })
      );

      if (loginError) throw loginError;

      const { data: perfil, error: perfilError } = await conTimeout(
        supabase
          .from("perfiles")
          .select("rol, activo")
          .eq("id", sesion.user.id)
          .single()
      );

      if (perfilError) {
        throw new Error(
          "No se encontró tu perfil. Contacta al administrador."
        );
      }

      if (!perfil.activo) {
        await conTimeout(supabase.auth.signOut(), 5_000).catch(() => {});
        throw new Error(
          "Tu cuenta está pendiente de aprobación o fue desactivada. Contacta al administrador."
        );
      }

      setPassword("");

      // Vuelve al módulo solicitado si el rol tiene acceso; si no, al panel.
      const destino = puedeVerRuta(perfil.rol as Rol, next) ? next : "/panel";
      router.push(destino);
      router.refresh();

      // Mantiene el botón bloqueado mientras el panel termina de cargar.
      redirigiendo = true;
      window.setTimeout(() => setCargando(false), 15_000);
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : "Error al iniciar sesión.";
      const conocido = MENSAJES_ERROR.find(([fragmento]) =>
        mensaje.includes(fragmento)
      );

      setError(conocido ? conocido[1] : mensaje);

      try {
        await conTimeout(createClient().auth.signOut(), 5_000);
      } catch {
        // La sesión a medias se ignora; lo importante es liberar el botón.
      }
    } finally {
      if (!redirigiendo) setCargando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-texto">
          Iniciar sesión
        </h2>
        <p className="mt-1 text-sm text-tenue">
          Accede con tu correo institucional.
        </p>
      </div>

      {avisoInicial && (
        <div className={CLASE_AVISO[avisoInicial.tipo]}>
          {avisoInicial.texto}
        </div>
      )}

      {next !== "/panel" && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          Inicia sesión para continuar con el módulo que seleccionaste.
        </div>
      )}

      <form onSubmit={iniciarSesion} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Correo institucional
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="nombre@unitec.edu"
            disabled={cargando}
            className={CLASE_INPUT}
          />
        </label>

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-texto">Contraseña</span>
            <Link
              href="/recuperar"
              className="text-xs font-semibold text-acento transition hover:text-superficie-azul"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <input
              type={verPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tu contraseña"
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

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={cargando}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-superficie-azul py-3 text-base font-semibold text-white transition-colors hover:bg-acento disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cargando && <FiLoader className="size-5 animate-spin" />}
          {cargando ? "Iniciando sesión…" : "Iniciar sesión"}
        </button>
      </form>

      <p className="text-center text-sm text-tenue">
        ¿No tienes cuenta?{" "}
        <Link
          href={
            next !== "/panel"
              ? `/registro?next=${encodeURIComponent(next)}`
              : "/registro"
          }
          className="font-semibold text-acento transition hover:text-superficie-azul"
        >
          Crear cuenta
        </Link>
      </p>
    </div>
  );
}
