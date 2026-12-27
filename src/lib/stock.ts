/**
 * Estoque de remédios (puro, testado). O banco guarda a quantidade em casa
 * (`stock_qty`, null = sem controle), a unidade, quanto sai a cada dose e com
 * quantos dias de antecedência avisar. Cada dose TOMADA tira do estoque (gatilho
 * no banco); aqui ficam os textos e a conta de quantos dias ainda dá.
 */

export const STOCK_UNITS = ["comprimido", "capsula", "gota", "ml", "dose", "sache", "ampola", "aplicacao", "unidade"] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

/** Unidade → [singular, plural] (as mesmas da notificação, em _shared/reminders.ts). */
export const UNIT_TEXT: Record<StockUnit, [string, string]> = {
  comprimido: ["comprimido", "comprimidos"],
  capsula: ["cápsula", "cápsulas"],
  gota: ["gota", "gotas"],
  ml: ["ml", "ml"],
  dose: ["dose", "doses"],
  sache: ["sachê", "sachês"],
  ampola: ["ampola", "ampolas"],
  aplicacao: ["aplicação", "aplicações"],
  unidade: ["unidade", "unidades"],
};

export const ALERT_DAY_OPTIONS = [3, 5, 7, 10] as const;
export const DEFAULT_ALERT_DAYS = 5;

export const isStockUnit = (v: unknown): v is StockUnit => (STOCK_UNITS as readonly unknown[]).includes(v);

/** 12 → "12 comprimidos"; 1 → "1 comprimido"; 2.5 → "2,5 ml". */
export function qtyText(qty: number, unit: string | null | undefined): string {
  const [one, many] = UNIT_TEXT[isStockUnit(unit) ? unit : "unidade"];
  const n = Math.round(qty * 10) / 10;
  return `${String(n).replace(".", ",")} ${n === 1 ? one : many}`;
}

export interface StockFields {
  schedule_type?: "interval" | "times";
  dose_times?: string[];
  interval_hours: number;
  stock_qty?: number | string | null;
  stock_unit?: string | null;
  dose_qty?: number | string | null;
  stock_alert_days?: number | null;
}

/** Doses por dia pela agenda (horários fixos: quantos horários; intervalo: 24 / horas). */
export function dosesPerDay(m: StockFields): number {
  if (m.schedule_type === "times") return Math.max(1, m.dose_times?.length ?? 0);
  return 24 / Math.max(0.25, Number(m.interval_hours) || 24);
}

export type StockLevel = "ok" | "low" | "out";

export interface StockStatus {
  qty: number;
  unit: string;
  /** Dias que ainda dá, no ritmo da agenda (com fração). */
  days: number;
  level: StockLevel;
  /** "12 comprimidos" */
  qtyLabel: string;
  /** "dá para cerca de 6 dias" / "dá para menos de 1 dia" / "acabou" */
  daysLabel: string;
}

/** null = remédio sem controle de estoque. */
export function stockStatus(m: StockFields): StockStatus | null {
  if (m.stock_qty === null || m.stock_qty === undefined || m.stock_qty === "") return null;
  const qty = Math.max(0, Number(m.stock_qty));
  if (!Number.isFinite(qty)) return null;
  const unit = isStockUnit(m.stock_unit) ? m.stock_unit : "comprimido";
  const perDose = Number(m.dose_qty) > 0 ? Number(m.dose_qty) : 1;
  const days = qty / (perDose * dosesPerDay(m));
  const alert = m.stock_alert_days ?? DEFAULT_ALERT_DAYS;
  const level: StockLevel = qty <= 0 || qty < perDose ? "out" : days <= alert ? "low" : "ok";
  const whole = Math.floor(days);
  const daysLabel =
    level === "out" ? "acabou" : whole < 1 ? "dá para menos de 1 dia" : whole === 1 ? "dá para cerca de 1 dia" : `dá para cerca de ${whole} dias`;
  return { qty, unit, days, level, qtyLabel: qtyText(qty, unit), daysLabel };
}

/** Dia em que acaba (meia-noite local do dia), ou null sem controle/acabado. */
export function runOutDate(s: StockStatus | null, now: number): Date | null {
  if (!s || s.level === "out") return null;
  const d = new Date(now + s.days * 86_400_000);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** "12", "2,5" → número válido para o estoque (0 a 100000, 1 casa), ou null. */
export function parseQty(v: string, { min = 0, max = 100000 }: { min?: number; max?: number } = {}): number | null {
  const t = v.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t) * 10) / 10;
  return n >= min && n <= max ? n : null;
}
