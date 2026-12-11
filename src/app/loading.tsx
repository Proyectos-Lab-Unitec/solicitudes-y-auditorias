import { FiLoader } from "react-icons/fi";

export default function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <div
        className="flex items-center gap-3 text-sm font-medium text-tenue"
        role="status"
        aria-live="polite"
      >
        <FiLoader className="size-5 animate-spin text-acento" />
        Cargando…
      </div>
    </div>
  );
}
