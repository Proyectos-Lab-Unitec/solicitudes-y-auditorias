import Link from "next/link";

export function TabsSolicitudes({
  activa,
}: {
  activa: "compras" | "mantenimiento" | "descarte";
}) {
  const items = [
    { clave: "compras" as const, href: "/panel/solicitudes", label: "Compras" },
    {
      clave: "mantenimiento" as const,
      href: "/panel/solicitudes/mantenimiento",
      label: "Mantenimiento",
    },
    {
      clave: "descarte" as const,
      href: "/panel/solicitudes/descarte",
      label: "Descarte",
    },
  ];

  return (
    <section className="grid grid-cols-3 gap-2">
      {items.map((item) =>
        item.clave === activa ? (
          <span
            key={item.clave}
            aria-current="page"
            className="flex min-h-14 w-full items-center justify-center rounded-lg bg-superficie-azul px-2 py-4 text-center text-xs font-semibold text-white sm:min-h-16 sm:px-4 sm:text-sm"
          >
            {item.label}
          </span>
        ) : (
          <Link
            key={item.clave}
            href={item.href}
            className="flex min-h-14 w-full items-center justify-center rounded-lg border border-borde bg-tarjeta px-2 py-4 text-center text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto sm:min-h-16 sm:px-4 sm:text-sm"
          >
            {item.label}
          </Link>
        )
      )}
    </section>
  );
}
