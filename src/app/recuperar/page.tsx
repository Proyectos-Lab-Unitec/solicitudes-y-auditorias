import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { RecuperarForm } from "./recuperar-form";

export const metadata: Metadata = {
  title: "Recuperar contraseña | Gestión de Laboratorios",
};

export default function RecuperarPage() {
  return (
    <AuthShell>
      <RecuperarForm />
    </AuthShell>
  );
}
