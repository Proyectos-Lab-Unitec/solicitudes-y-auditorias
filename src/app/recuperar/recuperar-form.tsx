"use client";

import { useState } from "react";
import Link from "next/link";
import { FiLoader } from "react-icons/fi";
import { CLASE_INPUT } from "@/lib/estilos";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";
import { conTimeout } from "@/lib/tiempo";

const MENSAJE_ENVIADO =
  "Si ese correo tiene una cuenta, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.";

export function RecuperarForm() {
  const [correo, setCorreo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");

  async function solicitarEnlace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cargando) return;

    setError("");
    setCargando(true);

    try {
      if (!supabaseConfigurado()) {
        throw new Error(
          "Falta configurar Supabase. Revisa las variables de entorno."
        );
      }

      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        "/restablecer"
      )}`;

      const { error: envioError } = await conTimeout(
        supabase.auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
          redirectTo,
        })
      );

      if (envioError) throw envioError;

      setEnviado(true);
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : "No se pudo enviar el enlace. Intenta de nuevo.";

      setError(
        mensaje.toLowerCase().includes("rate limit")
          ? "Se enviaron demasiadas solicitudes. Espera unos minutos e intenta de nuevo."
          : mensaje
      );
    } finally {
      setCargando(false);
    }
  }

  if (enviado) {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-green-100 text-2xl">
          ✉
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-texto">
            Revisa tu correo
          </h2>
          <p className="mt-2 text-sm leading-6 text-tenue">{MENSAJE_ENVIADO}</p>
        </div>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-superficie-azul py-3 text-base font-semibold text-white transition-colors hover:bg-acento"
        >
          Volver al inicio de sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-texto">
          Recuperar contraseña
        </h2>
        <p className="mt-1 text-sm text-tenue">
          Escribe tu correo institucional y te enviaremos un enlace para crear
          una nueva contraseña.
        </p>
      </div>

      <form onSubmit={solicitarEnlace} className="space-y-4">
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
          {cargando ? "Enviando enlace…" : "Enviar enlace"}
        </button>
      </form>

      <p className="text-center text-sm text-tenue">
        ¿Ya tienes tu contraseña?{" "}
        <Link
          href="/login"
          className="font-semibold text-acento transition hover:text-superficie-azul"
        >
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
