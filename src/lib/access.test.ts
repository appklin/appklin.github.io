import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import {
  dayText, deviceOf, groupSessions, IDLE_MS, lastAccessText, nextAccess, rangeText, SCREENS, screenInfo, screenOf, usageSummary, usageText,
  type AccessEvent, type UserUsage,
} from "./access.ts";

test("a lista de telas é a mesma do banco", () => {
  const sql = readFileSync(new URL("../../supabase/schema.sql", import.meta.url), "utf8");
  const list = /access_events_screen_chk check \(screen in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
  assert.deepEqual([...list.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort(), Object.keys(SCREENS).sort());
});

test("toda página do app (menos o login) tem chave", () => {
  const app = new URL("../app/", import.meta.url);
  const pages = (readdirSync(app, { recursive: true }) as string[])
    .map((f) => f.replace(/\\/g, "/"))
    .filter((f) => /(^|\/)page\.tsx$/.test(f) && existsSync(new URL(f, app)))
    .map((f) => `/${f.replace(/page\.tsx$/, "")}`)
    .filter((p) => p !== "/entrar/");
  assert.ok(pages.length > 10);
  for (const p of pages) assert.ok(screenOf(p), `falta a chave de ${p} em PATHS`);
  assert.equal(screenOf("/ajustes/ia"), "ajustes-ia", "sem a barra final");
  assert.equal(screenOf("/entrar/"), null);
  assert.equal(screenInfo("tela-antiga").label, "Outra tela");
});

test("aparelho: só o tipo", () => {
  assert.equal(deviceOf("Mozilla/5.0 (Linux; Android 14; Pixel 8)", 5), "android");
  assert.equal(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), "iphone");
  assert.equal(deviceOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "iphone", "iPad");
  assert.equal(deviceOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), "computador");
  assert.equal(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0), "computador");
  assert.equal(deviceOf("", 0), "outro");
});

test("novo acesso: ao abrir, após 30 min sem uso ou em outra conta", () => {
  let n = 0;
  const id = () => `s${++n}`;
  const a = nextAccess(null, { user: "ana", screen: "registros", at: 0 }, id);
  assert.deepEqual([a.access.id, a.log], ["s1", true]);
  const reload = nextAccess(a.access, { user: "ana", screen: "registros", at: 1000 }, id);
  assert.deepEqual([reload.access.id, reload.log, reload.access.at], ["s1", false, 1000], "recarga não repete");
  const b = nextAccess(reload.access, { user: "ana", screen: "exames", at: 2000 }, id);
  assert.deepEqual([b.access.id, b.log], ["s1", true]);
  const later = nextAccess(b.access, { user: "ana", screen: "exames", at: 2000 + IDLE_MS }, id);
  assert.deepEqual([later.access.id, later.log], ["s2", true], "mesma tela, acesso novo");
  const other = nextAccess(later.access, { user: "bia", screen: "exames", at: 2001 + IDLE_MS }, id);
  assert.deepEqual([other.access.id, other.log], ["s3", true]);
});

const ev = (id: number, session_id: string, screen: string, at: Date): AccessEvent => ({
  id, session_id, screen, device: "android", installed: true, created_at: at.toISOString(),
});

test("agrupa em acessos, do mais recente ao mais antigo, sem repetir eventos", () => {
  const t = (h: number, m: number) => new Date(2026, 11, 28, h, m);
  const events = [ev(4, "s2", "agenda", t(14, 10)), ev(3, "s2", "registros", t(14, 2)), ev(2, "s1", "exames", t(9, 0)), ev(2, "s1", "exames", t(9, 0))];
  const s = groupSessions(events);
  assert.deepEqual(s.map((x) => [x.id, x.events.map((e) => e.screen)]), [["s2", ["registros", "agenda"]], ["s1", ["exames"]]]);
  assert.equal(rangeText(s[0]), "14:02 às 14:10");
  assert.equal(rangeText(s[1]), "09:00");
});

test("textos e resumo", () => {
  const now = new Date(2026, 11, 28, 15, 0).getTime();
  const at = (d: number, h: number) => new Date(2026, 11, d, h, 5).toISOString();
  assert.equal(dayText(at(28, 0), now), "Hoje");
  assert.equal(dayText(at(27, 23), now), "Ontem");
  assert.match(dayText(at(21, 10), now), /21 de dez/);
  const u = (last: string | null, login: string | null = null): UserUsage => ({
    user_id: "x", email: "x@exemplo.com", created_at: at(1, 1), last_login_at: login, last_access_at: last, last_device: last ? "android" : null,
    accesses_30d: 1, screens_30d: 5,
  });
  assert.equal(lastAccessText(u(at(28, 14)), now), "Último acesso: Hoje, 14:05 · Android");
  assert.equal(lastAccessText(u(null, at(27, 9)), now), "Sem acesso registrado · último login: ontem");
  assert.equal(lastAccessText(u(null), now), "Nunca entrou");
  assert.equal(usageText(u(null)), "1 acesso e 5 telas abertas em 30 dias");
  assert.deepEqual(usageSummary([u(at(28, 1)), u(at(25, 1)), u(at(10, 1)), u(null)], now), { total: 4, today: 1, week: 2 });
});
