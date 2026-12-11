"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { FiLoader } from "react-icons/fi";

export function BotonEnviar({
  children,
  className,
  pendingText = "Guardando…",
  ariaLabel,
  title,
  formAction,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  ariaLabel?: string;
  title?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      formAction={formAction}
      disabled={pending}
      aria-label={ariaLabel}
      title={title}
      aria-busy={pending}
      className={className}
    >
      {pending ? (
        <>
          <FiLoader className="size-4 animate-spin" />
          {pendingText ? <span>{pendingText}</span> : null}
        </>
      ) : (
        children
      )}
    </button>
  );
}
