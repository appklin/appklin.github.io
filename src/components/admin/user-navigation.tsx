"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useNow } from "@/hooks/use-now";
import { useScreen } from "@/hooks/use-screen";
import { dayText, DEVICE_LABEL, groupSessions, lastAccessText, rangeText, screenInfo, timeText, type AccessEvent, type UserUsage } from "@/lib/access";
import { EVENTS_PAGE, getNavigation, listEvents, type UserNavigation as Navigation } from "@/lib/admin";
import { UserFacingError } from "@/lib/records";
import { readScreen } from "@/lib/screen-cache";
import { Stat } from "./user-list";

const CARD = "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

export function UserNavigation() {
  const id = useSearchParams().get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <p role="alert">Usuário não encontrado.</p>;
  return <Detail key={id} id={id} />;
}

function Detail({ id }: { id: string }) {
  // Vindo da lista, o e-mail e os totais aparecem na hora. Só na memória (dados de outra pessoa).
  const screen = useScreen<Navigation>(`admin:usuario:${id}`, () => getNavigation(id), { store: "memory" });
  const user = screen.data?.user ?? readScreen<UserUsage[]>("admin:usuarios")?.find((u) => u.user_id === id);
  const now = useNow();
  const [older, setOlder] = useState<AccessEvent[]>([]);
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  const events = [...(screen.data?.events ?? []), ...older];
  const sessions = groupSessions(events);
  const screens = screen.data?.screens ?? [];
  const top = screens[0]?.opens ?? 1;
  const hasMore = !ended && (screen.data?.events.length ?? 0) >= EVENTS_PAGE;

  async function loadMore() {
    setBusy(true);
    setMoreError(null);
    try {
      const page = await listEvents(id, Math.min(...events.map((e) => e.id)));
      setOlder((o) => [...o, ...page]);
      if (page.length < EVENTS_PAGE) setEnded(true);
    } catch (err) {
      setMoreError(err instanceof UserFacingError ? err.message : "Não foi possível carregar.");
    }
    setBusy(false);
  }

  if (screen.data && !screen.data.user) return <p role="alert">Usuário não encontrado.</p>;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="break-words text-xl font-semibold tracking-tight">{user ? (user.email ?? "Sem e-mail") : "Navegação"}</h1>
        {user ? (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {lastAccessText(user, now)}
            <span className="block">Conta criada em {new Date(user.created_at).toLocaleDateString("pt-BR")}</span>
          </p>
        ) : null}
      </div>

      {user ? (
        <section aria-label="Resumo de 30 dias" className="grid grid-cols-2 gap-2">
          <Stat value={user.accesses_30d} label="acessos em 30 dias" />
          <Stat value={user.screens_30d} label="telas abertas em 30 dias" />
        </section>
      ) : null}

      {screen.error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {screen.error}
        </p>
      ) : null}
      {screen.loading ? <Spinner label="Carregando…" /> : null}

      {screens.length > 0 ? (
        <section aria-label="Telas mais abertas" className={CARD}>
          <h2 className="font-semibold">Telas mais abertas (30 dias)</h2>
          <ul className="mt-3 flex flex-col gap-2.5 text-sm">
            {screens.map((s) => (
              <li key={s.screen}>
                <span className="flex justify-between gap-3">
                  <span>{screenInfo(s.screen).label}</span>
                  <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{s.opens}</span>
                </span>
                <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <span className="block h-full rounded-full bg-teal-600" style={{ width: `${(s.opens / top) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {screen.data ? (
        <section aria-label="Acessos">
          <h2 className="mb-2 font-semibold">Acessos</h2>
          {sessions.length === 0 ? <p className="text-sm text-zinc-500">Nenhum acesso registrado nos últimos 90 dias.</p> : null}
          <ul className="flex flex-col gap-2">
            {sessions.map((s, i) => (
              <li key={s.id}>
                <details open={i === 0} className={CARD}>
                  <summary className="cursor-pointer">
                    <span className="font-semibold">
                      {dayText(s.start, now)}, {rangeText(s)}
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      {DEVICE_LABEL[s.device] ?? DEVICE_LABEL.outro} · {s.installed ? "app instalado" : "navegador"} · {s.events.length}{" "}
                      {s.events.length === 1 ? "tela" : "telas"}
                    </span>
                  </summary>
                  <ol className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
                    {s.events.map((e) => (
                      <li key={e.id} className="flex items-center gap-3">
                        <time dateTime={e.created_at} className="tabular-nums text-zinc-500">
                          {timeText(e.created_at)}
                        </time>
                        <span aria-hidden>{screenInfo(e.screen).ico}</span>
                        <span>{screenInfo(e.screen).label}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              </li>
            ))}
          </ul>
          {moreError ? (
            <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
              {moreError}
            </p>
          ) : null}
          {hasMore ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadMore()}
              className="mt-3 w-full rounded-xl border border-teal-700 py-3 text-sm font-semibold text-teal-800 disabled:opacity-50 dark:border-teal-400 dark:text-teal-200"
            >
              {busy ? "Carregando…" : "Ver acessos mais antigos"}
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
