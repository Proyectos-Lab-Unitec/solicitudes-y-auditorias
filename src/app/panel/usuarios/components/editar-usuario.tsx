"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import { actualizarUsuario } from "../actions";

export function EditarUsuarioModal({
  id,
  nombre,
  correo,
  area,
  esPropio,
  onClose,
}: {
  id: string;
  nombre: string;
  correo: string;
  area: string | null;
  esPropio: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando) return;

    const formData = new FormData(event.currentTarget);
    setGuardando(true);
    setError("");

    try {
      const resultado = await actualizarUsuario(id, {
        nombre: String(formData.get("nombre") ?? ""),
        correo: String(formData.get("correo") ?? ""),
        area: String(formData.get("area") ?? ""),
        password: String(formData.get("password") ?? ""),
      });

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo actualizar el usuario.");
        return;
      }

      onClose();
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar el usuario."
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalEdicion
      titulo="Editar usuario"
      etiqueta="Usuario / Editar"
      descripcion="Actualiza los datos de la cuenta."
      guardando={guardando}
      error={error}
      idTitulo="titulo-editar-usuario"
      onClose={onClose}
      onGuardar={guardar}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nombre completo
        </span>
        <input
          name="nombre"
          type="text"
          required
          autoFocus
          defaultValue={nombre}
          disabled={guardando}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Correo institucional
        </span>
        <input
          name="correo"
          type="email"
          required
          defaultValue={correo}
          readOnly={esPropio}
          disabled={guardando}
          className={`${CLASE_INPUT} ${
            esPropio ? "bg-superficie-clara text-tenue" : ""
          }`}
        />
        {esPropio && (
          <span className="mt-1 block text-xs text-tenue">
            No puedes cambiar tu propio correo desde aquí.
          </span>
        )}
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Área (opcional)
        </span>
        <input
          name="area"
          type="text"
          defaultValue={area ?? ""}
          disabled={guardando}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nueva contraseña (opcional)
        </span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Dejar vacío para conservar la actual"
          disabled={guardando}
          className={CLASE_INPUT}
        />
        <span className="mt-1 block text-xs text-tenue">
          Si la escribes, debe tener al menos 8 caracteres.
        </span>
      </label>
    </ModalEdicion>
  );
}
