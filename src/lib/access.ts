/**
 * Acessos (menu do administrador): regras puras, sem rede nem navegador.
 * Só entra a CHAVE da tela, nunca a URL (que tem ids) nem conteúdo.
 */

/** Chave → rótulo e emoji. A mesma lista está no check access_events_screen_chk do schema.sql. */
export const SCREENS = {
  registros: { label: "Registros", ico: "🏠" },
  registro: { label: "Nota de um registro", ico: "📝" },
  gravar: { label: "Novo registro", ico: "🎤" },
  remedios: { label: "Remédios", ico: "💊" },
  remedio: { label: "Detalhe de um remédio", ico: "💊" },
  "remedio-editar": { label: "Cadastro de remédio", ico: "✏️" },
  pressao: { label: "Pressão", ico: "❤️" },
  exames: { label: "Exames", ico: "🧪" },
  exame: { label: "Detalhe de um exame", ico: "🧪" },
  "exame-editar": { label: "Cadastro de exame", ico: "✏️" },
  agenda: { label: "Agenda", ico: "📅" },
  compromisso: { label: "Detalhe de um compromisso", ico: "📅" },
  "compromisso-editar": { label: "Cadastro de compromisso", ico: "✏️" },
  ajustes: { label: "Ajustes", ico: "⚙️" },
  "ajustes-ia": { label: "Testar a IA", ico: "✨" },
  acessos: { label: "Acessos dos usuários", ico: "👥" },
  "acessos-usuario": { label: "Navegação de um usuário", ico: "👥" },
} as const;

export type ScreenKey = keyof typeof SCREENS;

const PATHS: Record<string, ScreenKey> = {
  "/": "registros",
  "/registro/": "registro",
  "/gravar/": "gravar",
  "/medicamentos/": "remedios",
  "/medicamentos/detalhe/": "remedio",
  "/medicamentos/editar/": "remedio-editar",
  "/pressao/": "pressao",
  "/exames/": "exames",
  "/exames/detalhe/": "exame",
  "/exames/editar/": "exame-editar",
  "/agenda/": "agenda",
  "/agenda/detalhe/": "compromisso",
  "/agenda/editar/": "compromisso-editar",
  "/ajustes/": "ajustes",
  "/ajustes/ia/": "ajustes-ia",
  "/ajustes/acessos/": "acessos",
  "/ajustes/acessos/usuario/": "acessos-usuario",
};

/** Caminho (sem basePath e sem query) → chave; tela desconhecida = null (não registra). */
export function screenOf(path: string): ScreenKey | null {
  return PATHS[path.endsWith("/") ? path : `${path}/`] ?? null;
}

export function screenInfo(key: string): { label: string; ico: string } {
  return (SCREENS as Record<string, { label: string; ico: string }>)[key] ?? { label: "Outra tela", ico: "📄" };
}

export type Device = "android" | "iphone" | "computador" | "outro";

export const DEVICE_LABEL: Record<Device, string> = {
  android: "Android",
  iphone: "iPhone ou iPad",
  computador: "Computador",
  outro: "Outro aparelho",
};

/** Só o tipo do aparelho. O iPad se apresenta como Mac: o toque o denuncia. */
export function deviceOf(userAgent: string, touchPoints: number): Device {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) return "iphone";
  if (/windows|macintosh|linux|cros/i.test(userAgent)) return "computador";
  return "outro";
}

/** Acesso em andamento neste aparelho. */
export interface CurrentAccess {
  user: string;
  id: string;
  screen: ScreenKey;
  /** Último sinal de uso (ms). */
  at: number;
}

/** Sem uso por este tempo, a próxima tela conta como um novo acesso. */
export const IDLE_MS = 30 * 60_000;

/**
 * Próximo estado ao mostrar uma tela. `log` = false quando é a mesma tela do
 * mesmo acesso (recarga, desbloqueio, volta rápida ao app).
 */
export function nextAccess(
  prev: CurrentAccess | null,
  now: { user: string; screen: ScreenKey; at: number },
  newId: () => string,
): { access: CurrentAccess; log: boolean } {
  const same = prev !== null && prev.user === now.user && now.at - prev.at < IDLE_MS;
  return { access: { ...now, id: same ? prev.id : newId() }, log: !same || prev.screen !== now.screen };
}

export interface AccessEvent {
  id: number;
  session_id: string;
  screen: string;
  device: Device;
  installed: boolean;
  created_at: string;
}

export interface AccessSession {
  id: string;
  device: Device;
  installed: boolean;
  /** Primeira e última tela abertas. */
  start: string;
  end: string;
  /** Na ordem em que foram abertas. */
  events: AccessEvent[];
}

/** Junta os eventos (mais recentes primeiro) em acessos, também do mais recente ao mais antigo. */
export function groupSessions(events: AccessEvent[]): AccessSession[] {
  const byId = new Map<string, AccessEvent[]>();
  const seen = new Set<number>();
  for (const e of events) {
    if (seen.has(e.id)) continue; // página carregada duas vezes
    seen.add(e.id);
    const list = byId.get(e.session_id);
    if (list) list.push(e);
    else byId.set(e.session_id, [e]);
  }
  return [...byId].map(([id, list]) => {
    const ordered = [...list].sort((a, b) => a.id - b.id);
    const last = ordered[ordered.length - 1];
    return { id, device: last.device, installed: last.installed, start: ordered[0].created_at, end: last.created_at, events: ordered };
  });
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** "Hoje", "Ontem" ou "seg., 21 de dez." no fuso do aparelho. */
export function dayText(iso: string, now: number): string {
  const d = new Date(iso);
  const today = new Date(now);
  if (dayKey(d) === dayKey(today)) return "Hoje";
  if (dayKey(d) === dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))) return "Ontem";
  const year = d.getFullYear() === today.getFullYear() ? {} : ({ year: "numeric" } as const);
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short", ...year });
}

export function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** "14:02" ou "14:02 às 14:10" (da primeira à última tela aberta). */
export function rangeText(s: Pick<AccessSession, "start" | "end">): string {
  const a = timeText(s.start);
  const b = timeText(s.end);
  return a === b ? a : `${a} às ${b}`;
}

export interface UserUsage {
  user_id: string;
  email: string | null;
  created_at: string;
  last_login_at: string | null;
  last_access_at: string | null;
  last_device: Device | null;
  accesses_30d: number;
  screens_30d: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function lastAccessText(u: UserUsage, now: number): string {
  if (u.last_access_at) {
    const device = u.last_device ? ` · ${DEVICE_LABEL[u.last_device]}` : "";
    return `Último acesso: ${dayText(u.last_access_at, now)}, ${timeText(u.last_access_at)}${device}`;
  }
  // Os acessos só começaram a ser guardados quando este menu foi criado.
  return u.last_login_at ? `Sem acesso registrado · último login: ${dayText(u.last_login_at, now).toLowerCase()}` : "Nunca entrou";
}

export function usageText(u: UserUsage): string {
  return `${plural(u.accesses_30d, "acesso", "acessos")} e ${plural(u.screens_30d, "tela aberta", "telas abertas")} em 30 dias`;
}

/** Quantos usuários existem, usaram hoje e nos últimos 7 dias. */
export function usageSummary(users: UserUsage[], now: number): { total: number; today: number; week: number } {
  const last = users.filter((u) => u.last_access_at).map((u) => Date.parse(u.last_access_at as string));
  const today = dayKey(new Date(now));
  return {
    total: users.length,
    today: last.filter((t) => dayKey(new Date(t)) === today).length,
    week: last.filter((t) => now - t < 7 * 86_400_000).length,
  };
}
