"use client";

import { useEffect, useState } from "react";
import { FiDownload, FiLoader } from "react-icons/fi";

export function BotonDescarga({
  href,
  children = "Descargar Excel",
  className,
}: {
  href: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [descargando, setDescargando] = useState(false);

  useEffect(() => {
    if (!descargando) return;
    const temporizador = window.setTimeout(() => setDescargando(false), 6000);
    return () => window.clearTimeout(temporizador);
  }, [descargando]);

  return (
    <a
      href={href}
      onClick={() => setDescargando(true)}
      aria-busy={descargando}
      className={className}
    >
      {descargando ? (
        <FiLoader className="size-4 animate-spin" />
      ) : (
        <FiDownload className="size-4" />
      )}
      {descargando ? "Generando…" : children}
    </a>
  );
}
