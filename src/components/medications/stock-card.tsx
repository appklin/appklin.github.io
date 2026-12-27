"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Sheet } from "@/components/ui/sheet";
import { addStock, setStock } from "@/lib/medications";
import { UserFacingError } from "@/lib/records";
import { parseQty, qtyText, runOutDate, stockStatus, UNIT_TEXT, isStockUnit, type StockLevel } from "@/lib/stock";
import type { Medication } from "@/lib/types";

const input =
  "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:border-zinc-700 dark:bg-zinc-900";

const LEVEL_STYLE: Record<StockLevel, string> = {
  ok: "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
  low: "border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950",
  out: "border-red-500 bg-red-50 dark:border-red-700 dark:bg-red-950",
};

const QUICK_ADD = [10, 20, 30, 60];

type Mode = "add" | "set";

/** Aviso curto no cartão da lista (só quando está acabando ou acabou). */
export function StockBadge({ medication: m }: { medication: Medication }) {
  const s = stockStatus(m);
  if (!m.is_active || !s || s.level === "ok") return null;
  return (
    <p
      className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${s.level === "out" ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100" : "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"}`}
    >
      <span aria-hidden>📦</span>
      {s.level === "out" ? "Estoque acabou" : `Acabando: ${s.qtyLabel} (${s.daysLabel.replace("dá para ", "")})`}
    </p>
  );
}

/** Estoque no detalhe do remédio: quanto tem, até quando dá, "Comprei mais" e "Contei e tenho". */
export function StockCard({ medication: m, now, onChanged }: { medication: Medication; now: number; onChanged: () => Promise<unknown> | void }) {
  const s = stockStatus(m);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("add");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!s) {
    return (
      <section className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <span aria-hidden className="text-2xl">
          📦
        </span>
        <span className="flex-1">
          <span className="block font-medium">Estoque</span>
          <span className="block text-xs text-zinc-500">Saiba quantos tem em casa e receba aviso antes de acabar.</span>
        </span>
        <Link href={`/medicamentos/editar/?id=${m.id}`} className="rounded-xl border border-teal-600 px-3 py-2 text-sm font-medium text-teal-700 dark:text-teal-300">
          Controlar
        </Link>
      </section>
    );
  }

  const unit = isStockUnit(m.stock_unit) ? m.stock_unit : "comprimido";
  const end = runOutDate(s, now);
  const endText = end ? end.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) : null;

  function openSheet(next: Mode) {
    setMode(next);
    setQty(next === "set" ? String(Math.round(s!.qty * 10) / 10).replace(".", ",") : "");
    setError(null);
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseQty(qty, { min: mode === "add" ? 0.1 : 0 });
    if (n === null) {
      setError(mode === "add" ? "Quantos você comprou? Um número maior que zero." : "Quantos tem em casa? Um número de 0 a 100000.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await (mode === "add" ? addStock(m.id, n) : setStock(m.id, n));
      setOpen(false);
      await onChanged();
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : "Erro inesperado.");
    }
    setBusy(false);
  }

  return (
    <>
    <section aria-label="Estoque" className={`rounded-2xl border-2 p-4 ${LEVEL_STYLE[s.level]}`}>
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">📦 Estoque</h2>
      <p className="text-2xl font-semibold tabular-nums">{s.qtyLabel}</p>
      <p className={`text-sm ${s.level === "out" ? "font-semibold text-red-800 dark:text-red-200" : s.level === "low" ? "font-semibold text-amber-900 dark:text-amber-100" : "text-zinc-600 dark:text-zinc-400"}`}>
        {s.level === "out"
          ? "O estoque acabou. Compre mais para não ficar sem."
          : `${s.daysLabel[0].toUpperCase()}${s.daysLabel.slice(1)}${m.is_active && endText ? ` (até ${endText})` : ""}${s.level === "low" ? ". Hora de comprar mais." : "."}`}
      </p>
      <p className="mt-1 text-xs text-zinc-500">
        Cada dose usa {qtyText(Number(m.dose_qty ?? 1), unit)}. Aviso quando der para {m.stock_alert_days ?? 5} dias ou menos.
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => openSheet("add")} className="flex-1 rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800">
          + Comprei mais
        </button>
        <button type="button" onClick={() => openSheet("set")} className="rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-medium dark:border-zinc-700 dark:bg-zinc-900">
          Contei
        </button>
      </div>
    </section>

      <Sheet open={open} onClose={() => setOpen(false)} title={mode === "add" ? "Comprei mais" : "Contei o estoque"}>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <div role="radiogroup" aria-label="Como atualizar o estoque" className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
            {(
              [
                ["add", "Comprei mais"],
                ["set", "Contei e tenho"],
              ] as [Mode, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={mode === k}
                onClick={() => {
                  setMode(k);
                  setQty(k === "set" ? String(Math.round(s.qty * 10) / 10).replace(".", ",") : "");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-sm font-medium transition ${mode === k ? "bg-white text-teal-800 shadow-sm dark:bg-zinc-950 dark:text-teal-200" : "text-zinc-600 dark:text-zinc-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <label htmlFor="stock-amount" className="text-sm text-zinc-600 dark:text-zinc-400">
            {mode === "add" ? `Quantidade comprada (${UNIT_TEXT[unit][1]})` : `Quantidade em casa agora (${UNIT_TEXT[unit][1]})`}
          </label>
          <input id="stock-amount" inputMode="decimal" className={input} value={qty} onChange={(e) => setQty(e.target.value)} aria-invalid={Boolean(error)} />
          {mode === "add" ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quantidades comuns">
              {QUICK_ADD.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQty(String(n))}
                  className={`rounded-full px-4 py-2 text-sm font-medium ${qty === String(n) ? "bg-teal-700 text-white" : "border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"}`}
                >
                  +{n}
                </button>
              ))}
            </div>
          ) : null}
          {mode === "add" && parseQty(qty, { min: 0.1 }) !== null ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Vai ficar com {qtyText(s.qty + parseQty(qty, { min: 0.1 })!, unit)}.</p>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className="rounded-2xl bg-teal-700 px-4 py-4 text-lg font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
            {busy ? "Salvando…" : "Salvar"}
          </button>
        </form>
      </Sheet>
    </>
  );
}
