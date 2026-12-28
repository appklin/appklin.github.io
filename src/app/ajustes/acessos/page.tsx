import type { Metadata } from "next";
import { UserList } from "@/components/admin/user-list";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = { title: "Acessos" };

export default function AccessPage() {
  return (
    <AppShell title="Acessos" back="/ajustes/">
      <UserList />
    </AppShell>
  );
}
