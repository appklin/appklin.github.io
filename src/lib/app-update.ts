/**
 * Ajustes → "Atualizar o app": procura uma publicação nova agora, sem esperar
 * a próxima abertura. Quem compara as versões é o Service Worker (public/sw.js,
 * mensagem "klin:verificar-versao"), porque é ele que guarda as páginas.
 */

export type UpdateCheck = "nova" | "atual" | "offline";

const ANSWER_TIMEOUT_MS = 10_000;

/** "Versão de 27/12/2026, 17:01" (hora do aparelho). Vazio se a data não veio no build. */
export function formatBuild(iso: string | undefined, timeZone?: string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const text = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone }).format(d);
  return `Versão de ${text}`;
}

export function buildLabel(): string {
  return formatBuild(process.env.NEXT_PUBLIC_BUILD_TIME);
}

/**
 * "nova": há versão nova, já baixada; recarregue. "atual": nada mudou.
 * "offline": sem rede. Sem Service Worker (ou um antigo que não responde),
 * devolve "nova": recarregar busca o site na rede, que é o que se quer.
 */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return "nova";
  if (!navigator.onLine) return "offline";
  const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  // O próprio sw.js também pode ter mudado: a versão nova se instala e assume sozinha.
  await reg?.update().catch(() => {});
  if (reg?.installing || reg?.waiting) return "nova";
  const sw = navigator.serviceWorker.controller;
  if (!sw) return "nova";

  return new Promise<UpdateCheck>((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve("nova"), ANSWER_TIMEOUT_MS);
    channel.port1.onmessage = (e: MessageEvent) => {
      window.clearTimeout(timer);
      const data = e.data as { ok?: boolean; nova?: boolean } | null;
      resolve(!data?.ok ? "offline" : data.nova ? "nova" : "atual");
    };
    sw.postMessage({ type: "klin:verificar-versao" }, [channel.port2]);
  });
}
