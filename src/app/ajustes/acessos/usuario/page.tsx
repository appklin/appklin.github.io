import type { Metadata } from "next";
import { Suspense } from "react";
import { UserNavigation } from "@/components/admin/user-navigation";
import { AppShell } from "@/components/app-shell";
import { Spinner } from "@/components/ui/spinner";

export const metadata: Metadata = { title: "Navegação" };

export default function UserNavigationPage() {
  return (
    <AppShell title="Navegação" back="/ajustes/acessos/">
      <Suspense fallback={<Spinner label="Carregando…" />}>
        <UserNavigation />
      </Suspense>
    </AppShell>
  );
}
