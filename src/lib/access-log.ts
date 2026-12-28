/**
 * Registra a tela aberta (ver access.ts). Nunca atrapalha o uso: sem internet
 * ou com erro, simplesmente não registra.
 */
import { deviceOf, nextAccess, type CurrentAccess, type ScreenKey } from "./access";
import { getSupabase } from "./supabase";

// sessionStorage: sobrevive à recarga e some quando o app é fechado (= acesso novo).
const KEY = "klin:acesso";

function read(): CurrentAccess | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as CurrentAccess | null;
  } catch {
    return null;
  }
}

function write(access: CurrentAccess) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(access));
  } catch {
    // sem armazenamento: cada recarga conta como um acesso
  }
}

export function logScreen(user: string, screen: ScreenKey) {
  if (navigator.onLine === false) return;
  const { access, log } = nextAccess(read(), { user, screen, at: Date.now() }, () => crypto.randomUUID());
  write(access);
  if (!log) return;
  void getSupabase()
    .rpc("log_access", {
      p_session: access.id,
      p_screen: screen,
      p_device: deviceOf(navigator.userAgent, navigator.maxTouchPoints),
      p_installed: window.matchMedia("(display-mode: standalone)").matches,
    })
    .then(
      () => undefined,
      () => undefined,
    );
}

/** Ao sair da tela (segundo plano): os 30 min sem uso contam a partir daqui. */
export function touchAccess() {
  const current = read();
  if (current) write({ ...current, at: Date.now() });
}
