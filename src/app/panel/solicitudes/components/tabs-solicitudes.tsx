import Link from "next/link";

export function TabsSolicitudes({
  activa,
}: {
  activa: "compras" | "mantenimiento";
}) {
  const items = [
    { clave: "compras" as const, href: "/panel/solicitudes", label: "Compras" },
    {
      clave: "mantenimiento" as const,
      href: "/panel/solicitudes/mantenimiento",
      label: "Mantenimiento",
    },
  ];

  return (
    <section className="flex flex-wrap gap-2">
      {items.map((item) =>
        item.clave === activa ? (
          <span
            key={item.clave}
            className="rounded-lg bg-superficie-azul px-3 py-2 text-sm font-semibold text-white"
          >
            {item.label}
          </span>
        ) : (
          <Link
            key={item.clave}
            href={item.href}
            className="rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
          >
            {item.label}
          </Link>
        )
      )}
    </section>
  );
}
