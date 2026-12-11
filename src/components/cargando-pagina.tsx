import { FiLoader } from "react-icons/fi";

export function CargandoPagina({
  mensaje = "Cargando…",
}: {
  mensaje?: string;
}) {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm font-medium text-tenue">
        <FiLoader className="size-5 animate-spin text-acento" />
        {mensaje}
      </div>

      <div className="h-24 animate-pulse rounded-xl border border-borde bg-tarjeta" />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-36 animate-pulse rounded-xl border border-borde bg-tarjeta"
          />
        ))}
      </div>
    </div>
  );
}
