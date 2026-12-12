import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { RestablecerForm } from "./restablecer-form";

export const metadata: Metadata = {
  title: "Nueva contraseña | Gestión de Laboratorios",
};

export default function RestablecerPage() {
  return (
    <AuthShell>
      <RestablecerForm />
    </AuthShell>
  );
}
