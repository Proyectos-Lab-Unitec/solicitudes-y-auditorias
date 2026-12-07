"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiInfo,
  FiX,
} from "react-icons/fi";

type TipoToast = "success" | "error" | "info";

type Toast = {
  id: string;
  tipo: TipoToast;
  mensaje: string;
};

type ToastContextValue = {
  success: (mensaje: string) => void;
  error: (mensaje: string) => void;
  info: (mensaje: string) => void;
  cerrar: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const DURACION_MS = 4500;

const ESTILOS: Record<
  TipoToast,
  { icono: string; borde: string; fondo: string }
> = {
  success: {
    icono: "text-green-600",
    borde: "border-green-200",
    fondo: "bg-white",
  },
  error: {
    icono: "text-red-600",
    borde: "border-red-200",
    fondo: "bg-white",
  },
  info: {
    icono: "text-acento",
    borde: "border-blue-200",
    fondo: "bg-white",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, number>());

  const cerrar = useCallback((id: string) => {
    setToasts((actuales) => actuales.filter((toast) => toast.id !== id));

    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const mostrar = useCallback(
    (tipo: TipoToast, mensaje: string) => {
      const id = crypto.randomUUID();

      setToasts((actuales) => [...actuales, { id, tipo, mensaje }]);

      const timer = window.setTimeout(() => {
        cerrar(id);
      }, DURACION_MS);

      timers.current.set(id, timer);
    },
    [cerrar]
  );

  const success = useCallback(
    (mensaje: string) => mostrar("success", mensaje),
    [mostrar]
  );
  const error = useCallback(
    (mensaje: string) => mostrar("error", mensaje),
    [mostrar]
  );
  const info = useCallback(
    (mensaje: string) => mostrar("info", mensaje),
    [mostrar]
  );

  useEffect(() => {
    const pendientes = timers.current;

    return () => {
      pendientes.forEach((timer) => window.clearTimeout(timer));
      pendientes.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ success, error, info, cerrar }),
    [success, error, info, cerrar]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 top-4 z-[70] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onClose={() => cerrar(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({
  toast,
  onClose,
}: {
  toast: Toast;
  onClose: () => void;
}) {
  const estilo = ESTILOS[toast.tipo];
  const Icono =
    toast.tipo === "success"
      ? FiCheckCircle
      : toast.tipo === "error"
        ? FiAlertCircle
        : FiInfo;

  return (
    <div
      role={toast.tipo === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border ${estilo.borde} ${estilo.fondo} px-4 py-3 shadow-lg ring-1 ring-black/5`}
    >
      <Icono
        aria-hidden
        className={`mt-0.5 size-5 shrink-0 ${estilo.icono}`}
      />
      <p className="min-w-0 flex-1 text-sm leading-6 text-texto">
        {toast.mensaje}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar notificación"
        className="-mr-1 -mt-1 rounded-lg p-1 text-tenue transition hover:bg-superficie-clara hover:text-texto"
      >
        <FiX className="size-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const contexto = useContext(ToastContext);

  if (!contexto) {
    throw new Error("useToast debe usarse dentro de ToastProvider.");
  }

  return contexto;
}
