"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FiCheck, FiChevronDown, FiPlus, FiTag, FiX } from "react-icons/fi";
import { normalizarComparacion } from "@/lib/compras";
import { CLASE_INPUT } from "@/lib/estilos";
import type { CategoriaCompra } from "@/lib/tipos-compra";

type Opcion =
  | { tipo: "ninguna" }
  | { tipo: "categoria"; categoria: CategoriaCompra }
  | { tipo: "crear"; nombre: string };

/**
 * Selector de categoría con búsqueda y creación inline.
 *
 * Se abre al hacer clic o enfocar el campo (no exige doble clic como el
 * `datalist` nativo) y muestra todas las categorías activas.
 */
export function SelectorCategoria({
  categorias,
  valorInicial = "",
  disabled = false,
}: {
  categorias: CategoriaCompra[];
  valorInicial?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const listboxId = `${id}-lista`;
  const ayudaId = `${id}-ayuda`;
  const avisoId = `${id}-aviso`;
  const contenedorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [valor, setValor] = useState(valorInicial);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  const activas = useMemo(
    () =>
      categorias
        .filter((categoria) => categoria.activo)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    [categorias]
  );

  const texto = valor.trim();
  const textoNormalizado = normalizarComparacion(texto);
  const exacta = textoNormalizado
    ? activas.find(
        (categoria) =>
          normalizarComparacion(categoria.nombre) === textoNormalizado
      )
    : undefined;
  const filtradas = textoNormalizado
    ? activas.filter((categoria) =>
        normalizarComparacion(categoria.nombre).includes(textoNormalizado)
      )
    : activas;
  const crearVisible = Boolean(texto) && !exacta;
  const inactivaActual = textoNormalizado
    ? categorias.find(
        (categoria) =>
          !categoria.activo &&
          normalizarComparacion(categoria.nombre) === textoNormalizado
      )
    : undefined;

  const opciones = useMemo<Opcion[]>(() => {
    const lista: Opcion[] = [{ tipo: "ninguna" }];

    for (const categoria of filtradas) {
      lista.push({ tipo: "categoria", categoria });
    }

    if (crearVisible) lista.push({ tipo: "crear", nombre: texto });

    return lista;
  }, [filtradas, crearVisible, texto]);

  // Se acota en render para no sincronizar estado con un efecto.
  const activoValido = Math.min(activo, opciones.length - 1);
  const opcionActiva = opciones[activoValido];
  const mostrarVacio = opciones.length === 1 && !crearVisible;

  useEffect(() => {
    if (!abierto) return;

    function alTocarFuera(evento: PointerEvent) {
      if (!contenedorRef.current?.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }

    document.addEventListener("pointerdown", alTocarFuera);
    return () => document.removeEventListener("pointerdown", alTocarFuera);
  }, [abierto]);

  /**
   * Primer elemento razonable al abrir o escribir: la coincidencia exacta,
   * la primera categoría filtrada o la opción de crear.
   */
  function indiceInicial(nuevoTexto: string) {
    const normalizado = normalizarComparacion(nuevoTexto);

    if (!normalizado) return 0;

    const filtradasNuevas = activas.filter((categoria) =>
      normalizarComparacion(categoria.nombre).includes(normalizado)
    );
    const exactaNueva = filtradasNuevas.find(
      (categoria) =>
        normalizarComparacion(categoria.nombre) === normalizado
    );

    if (exactaNueva) {
      return 1 + filtradasNuevas.indexOf(exactaNueva);
    }

    return 1;
  }

  function abrir() {
    if (disabled) return;

    setAbierto(true);
    setActivo(indiceInicial(valor));
  }

  function elegir(opcion: Opcion) {
    if (opcion.tipo === "ninguna") setValor("");
    if (opcion.tipo === "categoria") setValor(opcion.categoria.nombre);
    // En "crear" se conserva el texto para que el servidor cree la categoría.

    setAbierto(false);
    // El foco sigue en el input porque las opciones usan onMouseDown+
    // preventDefault; no hace falta leer el ref aquí.
  }

  function alTeclear(evento: React.ChangeEvent<HTMLInputElement>) {
    setValor(evento.target.value);
    setAbierto(true);
    setActivo(indiceInicial(evento.target.value));
  }

  function alSalir() {
    if (!textoNormalizado) return;

    const coincidencia = activas.find(
      (categoria) =>
        normalizarComparacion(categoria.nombre) === textoNormalizado
    );

    if (coincidencia) setValor(coincidencia.nombre);
  }

  function alPresionar(evento: React.KeyboardEvent<HTMLInputElement>) {
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      if (!abierto) {
        abrir();
        return;
      }
      setActivo(Math.min(activoValido + 1, opciones.length - 1));
      return;
    }

    if (evento.key === "ArrowUp") {
      evento.preventDefault();
      if (!abierto) {
        abrir();
        return;
      }
      setActivo(Math.max(activoValido - 1, 0));
      return;
    }

    if (evento.key === "Enter" && abierto) {
      evento.preventDefault();
      if (opcionActiva) elegir(opcionActiva);
      return;
    }

    if (evento.key === "Escape") {
      setAbierto(false);
      return;
    }

    if (evento.key === "Tab") {
      setAbierto(false);
    }
  }

  const activoId =
    abierto && !mostrarVacio ? `${id}-opcion-${activoValido}` : undefined;
  const descrito = inactivaActual ? `${ayudaId} ${avisoId}` : ayudaId;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-texto"
      >
        Categoría
      </label>

      <div ref={contenedorRef}>
        <div className="relative">
          <input
            ref={inputRef}
            id={id}
            name="categoria"
            type="text"
            value={valor}
            onChange={alTeclear}
            onFocus={abrir}
            onClick={abrir}
            onBlur={alSalir}
            onKeyDown={alPresionar}
            disabled={disabled}
            maxLength={40}
            autoComplete="off"
            role="combobox"
            aria-expanded={abierto}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activoId}
            aria-describedby={descrito}
            placeholder="Elige o escribe una nueva"
            className={`${CLASE_INPUT} pr-10`}
          />

          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(evento) => {
              evento.preventDefault();
              if (abierto) {
                setAbierto(false);
                return;
              }
              inputRef.current?.focus();
              abrir();
            }}
            disabled={disabled}
            aria-label={abierto ? "Ocultar categorías" : "Mostrar categorías"}
            aria-expanded={abierto}
            aria-controls={listboxId}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-tenue transition hover:text-acento disabled:opacity-50"
          >
            <FiChevronDown
              className={`size-4 transition-transform ${
                abierto ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {abierto && (
          <div className="mt-1 w-full overflow-hidden rounded-lg border border-borde bg-white shadow-xl">
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Categorías"
              className="max-h-56 overflow-y-auto p-1"
            >
              {mostrarVacio ? (
                <li className="px-3 py-6 text-center text-sm text-tenue">
                  No hay categorías activas. Escribe una nueva.
                </li>
              ) : (
                opciones.map((opcion, indice) => {
                  const seleccionada =
                    (opcion.tipo === "ninguna" && !texto) ||
                    (opcion.tipo === "categoria" &&
                      exacta?.id === opcion.categoria.id);
                  const esActiva = indice === activoValido;

                  return (
                    <li
                      key={
                        opcion.tipo === "categoria"
                          ? opcion.categoria.id
                          : opcion.tipo
                      }
                      id={`${id}-opcion-${indice}`}
                      role="option"
                      aria-selected={seleccionada}
                      onMouseDown={(evento) => evento.preventDefault()}
                      onMouseEnter={() => setActivo(indice)}
                      onClick={() => elegir(opcion)}
                      className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-2.5 text-sm transition ${
                        esActiva
                          ? "bg-superficie-clara text-texto"
                          : "text-tenue"
                      }`}
                    >
                      {opcion.tipo === "ninguna" && (
                        <>
                          <FiX className="size-3.5 shrink-0 text-tenue" />
                          <span className="min-w-0 flex-1 truncate">
                            Sin categoría
                          </span>
                          {seleccionada && (
                            <FiCheck className="size-4 shrink-0 text-acento" />
                          )}
                        </>
                      )}

                      {opcion.tipo === "categoria" && (
                        <>
                          <FiTag className="size-3.5 shrink-0 text-acento" />
                          <span className="min-w-0 flex-1 truncate">
                            {opcion.categoria.nombre}
                          </span>
                          {seleccionada && (
                            <FiCheck className="size-4 shrink-0 text-acento" />
                          )}
                        </>
                      )}

                      {opcion.tipo === "crear" && (
                        <>
                          <FiPlus className="size-3.5 shrink-0 text-acento" />
                          <span className="min-w-0 truncate">
                            Crear categoría «{opcion.nombre}»
                          </span>
                        </>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      <p id={ayudaId} className="mt-1 text-xs text-tenue">
        Haz clic para ver las categorías o escribe una nueva.
      </p>

      {inactivaActual && (
        <p id={avisoId} className="mt-1 text-xs text-amber-700">
          La categoría actual está inactiva. Elige otra o escribe una nueva.
        </p>
      )}
    </div>
  );
}
