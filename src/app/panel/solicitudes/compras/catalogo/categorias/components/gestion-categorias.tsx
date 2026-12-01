"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiEdit2, FiPlus, FiTag } from "react-icons/fi";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { CategoriaConUso } from "@/lib/tipos-compra";
import {
  cambiarActivoCategoria,
  crearCategoria,
  eliminarCategoria,
  renombrarCategoria,
} from "../../../../actions";

export function GestionCategorias({
  categorias,
}: {
  categorias: CategoriaConUso[];
}) {
  return (
    <div className="space-y-4">
      <NuevaCategoria />

      {categorias.length === 0 ? (
        <p className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center text-sm text-tenue">
          No hay categorías. Crea la primera arriba o desde el formulario de un
          ítem.
        </p>
      ) : (
        <div className="space-y-2">
          {categorias.map((categoria) => (
            <FilaCategoria key={categoria.id} categoria={categoria} />
          ))}
        </div>
      )}
    </div>
  );
}

function NuevaCategoria() {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  function crear(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    startTransition(async () => {
      const resultado = await crearCategoria(nombre);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo crear la categoría.");
        return;
      }

      setNombre("");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={crear}
      className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-4 sm:flex-row sm:items-end"
    >
      <label className="block flex-1">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nueva categoría
        </span>
        <input
          type="text"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          maxLength={40}
          required
          disabled={pendiente}
          placeholder="Ej. Seguridad"
          className={CLASE_INPUT_SM}
        />
      </label>

      <button
        type="submit"
        disabled={pendiente}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-superficie-azul px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-acento disabled:opacity-60"
      >
        <FiPlus className="size-4" />
        {pendiente ? "Creando…" : "Agregar"}
      </button>

      {error && (
        <p className="w-full text-sm text-red-600 sm:order-last">{error}</p>
      )}
    </form>
  );
}

function FilaCategoria({ categoria }: { categoria: CategoriaConUso }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(categoria.nombre);
  const [error, setError] = useState("");
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, startTransition] = useTransition();

  function guardarNombre(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    startTransition(async () => {
      const resultado = await renombrarCategoria(categoria.id, nombre);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo renombrar.");
        return;
      }

      setEditando(false);
      router.refresh();
    });
  }

  function alternarActivo() {
    setError("");

    startTransition(async () => {
      const resultado = await cambiarActivoCategoria(
        categoria.id,
        !categoria.activo
      );

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cambiar el estado.");
        return;
      }

      router.refresh();
    });
  }

  function eliminar() {
    setError("");

    startTransition(async () => {
      const resultado = await eliminarCategoria(categoria.id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar.");
        return;
      }

      setConfirmando(false);
      router.refresh();
    });
  }

  return (
    <article className="rounded-xl border border-borde bg-tarjeta p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-superficie-clara text-acento ring-1 ring-borde">
          <FiTag className="size-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-texto">
            {categoria.nombre}
          </p>
          <p className="text-xs text-tenue">{categoria.items} ítem(s)</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
              categoria.activo
                ? "bg-green-50 text-green-700 ring-green-100"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            {categoria.activo ? "Activa" : "Inactiva"}
          </span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setNombre(categoria.nombre);
              setEditando(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
          >
            <FiEdit2 className="size-3.5" />
            Editar
          </button>

          <button
            type="button"
            onClick={alternarActivo}
            disabled={pendiente}
            className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
          >
            {categoria.activo ? "Desactivar" : "Activar"}
          </button>

          <button
            type="button"
            onClick={() => {
              setError("");
              setConfirmando(true);
            }}
            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
          >
            Eliminar
          </button>
        </div>
      </div>

      {error && !editando && (
        <p className="mt-2 text-xs text-red-600">{error}</p>
      )}

      {editando && (
        <ModalEdicion
          titulo="Editar categoría"
          etiqueta="Catálogo / Categorías"
          descripcion="El nuevo nombre se aplicará a todos los ítems de la categoría."
          guardando={pendiente}
          error={error}
          idTitulo={`editar-categoria-${categoria.id}`}
          onClose={() => {
            if (!pendiente) {
              setEditando(false);
              setError("");
              setNombre(categoria.nombre);
            }
          }}
          onGuardar={guardarNombre}
          textoGuardar="Guardar cambios"
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Nombre
            </span>
            <input
              type="text"
              value={nombre}
              onChange={(evento) => setNombre(evento.target.value)}
              maxLength={40}
              required
              disabled={pendiente}
              className={CLASE_INPUT_SM}
            />
          </label>
        </ModalEdicion>
      )}

      <ModalConfirmacion
        abierto={confirmando}
        titulo="Eliminar categoría"
        descripcion="Esta acción no se puede deshacer."
        detalle={
          categoria.items > 0
            ? `${categoria.items} ítem(s) quedarán sin categoría.`
            : "La categoría se eliminará del catálogo."
        }
        etiqueta="Catálogo / Categorías"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmando(false)}
      />
    </article>
  );
}
