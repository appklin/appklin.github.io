"use client";

import Link from "next/link";
import { useState } from "react";
import { Chevron } from "@/components/settings/menu-ui";
import { Spinner } from "@/components/ui/spinner";
import { useNow } from "@/hooks/use-now";
import { useScreen } from "@/hooks/use-screen";
import { lastAccessText, usageSummary, usageText } from "@/lib/access";
import { listUsers } from "@/lib/admin";

export function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3 text-center dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );
}

/** Ajustes → Acessos dos usuários (só o administrador). */
export function UserList() {
  // Dados de outras pessoas: só na memória, nunca guardados no aparelho.
  const screen = useScreen("admin:usuarios", listUsers, { store: "memory" });
  const now = useNow();
  const [query, setQuery] = useState("");
  const users = screen.data;
  const term = query.trim().toLowerCase();
  const shown = users?.filter((u) => (u.email ?? "").toLowerCase().includes(term)) ?? [];
  const sum = users ? usageSummary(users, now) : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Acessos dos usuários</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Quem abriu o app, quando e em que telas, nos últimos 90 dias. O conteúdo dos registros de cada pessoa não aparece aqui.
        </p>
      </div>

      {screen.error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {screen.error}
        </p>
      ) : null}
      {screen.loading ? <Spinner label="Carregando…" /> : null}

      {users && sum ? (
        <>
          <section aria-label="Resumo" className="grid grid-cols-3 gap-2">
            <Stat value={sum.total} label={sum.total === 1 ? "usuário" : "usuários"} />
            <Stat value={sum.today} label="usaram hoje" />
            <Stat value={sum.week} label="em 7 dias" />
          </section>
          {users.length > 5 ? (
            <input
              type="search"
              aria-label="Buscar por e-mail"
              placeholder="Buscar por e-mail"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900"
            />
          ) : null}
          <ul
            aria-label="Usuários"
            className="divide-y divide-zinc-100 overflow-hidden rounded-[22px] border border-zinc-200/80 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {shown.map((u) => (
              <li key={u.user_id}>
                <Link href={`/ajustes/acessos/usuario/?id=${u.user_id}`} className="flex items-center gap-3.5 px-4 py-3.5 active:bg-zinc-50 dark:active:bg-zinc-800">
                  <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-700 font-semibold text-white">
                    {(u.email?.[0] ?? "?").toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{u.email ?? "Sem e-mail"}</span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-400">{lastAccessText(u, now)}</span>
                    <span className="block text-xs text-zinc-500">{usageText(u)}</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
            {shown.length === 0 ? <li className="px-4 py-6 text-center text-sm text-zinc-500">Nenhum usuário encontrado.</li> : null}
          </ul>
        </>
      ) : null}
    </div>
  );
}
