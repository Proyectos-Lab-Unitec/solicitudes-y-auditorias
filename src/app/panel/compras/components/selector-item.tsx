"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  FiCheck,
  FiChevronDown,
  FiPackage,
  FiPlus,
  FiTag,
} from "react-icons/fi";
import { normalizarComparacion } from "@/lib/compras";
import { CLASE_INPUT } from "@/lib/estilos";
import type { ItemCompra } from "@/lib/tipos-compra";

type Opcion =
  | { tipo: "item"; item: ItemCompra }
  | { tipo: "libre"; nombre: string };

type ValorItem = { itemId: string; nombre: string };

/**
 * Combobox de ítem: permite elegir uno del catálogo o escribir un nombre
 * libre. Si el usuario escribe y no selecciona, la línea se envía como ítem
 * nuevo.
 */
export function SelectorItem({
  items,
  valor,
  onChange,
  etiqueta,
  disabled = false,
}: {
  items: ItemCompra[];
  valor: ValorItem;
  onChange: (valor: ValorItem) => void;
  etiqueta: string;
  disabled?: boolean;
}) {
  const id = useId();
  const listboxId = `${id}-lista`;
  const ayudaId = `${id}-ayuda`;
  const contenedorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  const ordenados = useMemo(
    () =>
      [...items].sort((a, b) => {
        const categoriaA = a.categoria?.nombre ?? "Sin categoría";
        const categoriaB = b.categoria?.nombre ?? "Sin categoría";
        return (
          categoriaA.localeCompare(categoriaB, "es") ||
          a.nombre.localeCompare(b.nombre, "es")
        );
      }),
    [items]
  );

  const texto = valor.nombre.trim();
  const textoNormalizado = normalizarComparacion(texto);
  const filtrados = textoNormalizado
    ? ordenados.filter((item) => {
        const categoria = item.categoria?.nombre ?? "Sin categoría";
        return (
          normalizarComparacion(item.nombre).includes(textoNormalizado) ||
          normalizarComparacion(categoria).includes(textoNormalizado)
        );
      })
    : ordenados;
  const crearVisible = Boolean(texto) && !valor.itemId;
  const seleccionado = items.find((item) => item.id === valor.itemId);

  const opciones = useMemo<Opcion[]>(() => {
    const lista: Opcion[] = filtrados.map((item) => ({
      tipo: "item",
      item,
    }));

    if (crearVisible) lista.push({ tipo: "libre", nombre: texto });

    return lista;
  }, [filtrados, crearVisible, texto]);

  const activoValido =
    opciones.length === 0 ? -1 : Math.min(activo, opciones.length - 1);
  const opcionActiva =
    activoValido >= 0 ? opciones[activoValido] : undefined;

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

  function indiceInicial(nuevoTexto: string) {
    const normalizado = normalizarComparacion(nuevoTexto);

    if (!normalizado) return 0;

    const filtradosNuevos = ordenados.filter((item) => {
      const categoria = item.categoria?.nombre ?? "Sin categoría";
      return (
        normalizarComparacion(item.nombre).includes(normalizado) ||
        normalizarComparacion(categoria).includes(normalizado)
      );
    });

    const exacto = filtradosNuevos.find(
      (item) => normalizarComparacion(item.nombre) === normalizado
    );

    if (exacto) return filtradosNuevos.indexOf(exacto);

    return 0;
  }

  function abrir() {
    if (disabled) return;
    setAbierto(true);
    setActivo(indiceInicial(valor.nombre));
  }

  function elegir(opcion: Opcion) {
    if (opcion.tipo === "item") {
      onChange({ itemId: opcion.item.id, nombre: opcion.item.nombre });
    } else {
      onChange({ itemId: "", nombre: opcion.nombre });
    }

    setAbierto(false);
  }

  function alTeclear(evento: React.ChangeEvent<HTMLInputElement>) {
    const nuevo = evento.target.value;
    onChange({ itemId: "", nombre: nuevo });
    setAbierto(true);
    setActivo(indiceInicial(nuevo));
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
    abierto && opcionActiva ? `${id}-opcion-${activoValido}` : undefined;

  return (
    <div ref={contenedorRef} className="relative">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-medium text-tenue"
      >
        {etiqueta}
      </label>

      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={valor.nombre}
          onChange={alTeclear}
          onFocus={abrir}
          onClick={abrir}
          onKeyDown={alPresionar}
          disabled={disabled}
          maxLength={120}
          autoComplete="off"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activoId}
          aria-describedby={ayudaId}
          placeholder="Elige un ítem o escribe uno nuevo"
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
          aria-label={abierto ? "Ocultar ítems" : "Mostrar ítems"}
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
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-borde bg-white shadow-xl">
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Ítems del catálogo"
            className="max-h-64 overflow-y-auto p-1"
          >
            {opciones.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-tenue">
                No hay ítems registrados. Escribe el nombre y se enviará como
                ítem nuevo.
              </li>
            ) : (
              opciones.map((opcion, indice) => {
                const esActiva = indice === activoValido;
                const estaSeleccionada =
                  opcion.tipo === "item"
                    ? valor.itemId === opcion.item.id
                    : !valor.itemId && Boolean(texto);

                return (
                  <li
                    key={
                      opcion.tipo === "item" ? opcion.item.id : "item-libre"
                    }
                    id={`${id}-opcion-${indice}`}
                    role="option"
                    aria-selected={estaSeleccionada}
                    onMouseDown={(evento) => evento.preventDefault()}
                    onMouseEnter={() => setActivo(indice)}
                    onClick={() => elegir(opcion)}
                    className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-2.5 text-sm transition ${
                      esActiva
                        ? "bg-superficie-clara text-texto"
                        : "text-tenue"
                    }`}
                  >
                    {opcion.tipo === "item" ? (
                      <>
                        <FiPackage className="size-3.5 shrink-0 text-acento" />
                        <span className="min-w-0 flex-1 truncate">
                          {opcion.item.nombre}
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-[10px] text-tenue sm:flex">
                          <FiTag className="size-3" />
                          {opcion.item.categoria?.nombre ?? "Sin categoría"}
                        </span>
                        {estaSeleccionada && (
                          <FiCheck className="size-4 shrink-0 text-acento" />
                        )}
                      </>
                    ) : (
                      <>
                        <FiPlus className="size-3.5 shrink-0 text-acento" />
                        <span className="min-w-0 truncate">
                          Enviar «{opcion.nombre}» como ítem nuevo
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

      <p id={ayudaId} className="mt-1 text-xs text-tenue">
        {valor.itemId
          ? seleccionado?.descripcion || "Ítem del catálogo."
          : texto
            ? "Se enviará como ítem nuevo."
            : "Elige un ítem de la lista o escribe uno nuevo."}
      </p>
    </div>
  );
}
