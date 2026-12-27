import assert from "node:assert/strict";
import { test } from "node:test";
import { dosesPerDay, parseQty, qtyText, runOutDate, stockStatus } from "./stock.ts";

const med = { schedule_type: "times" as const, dose_times: ["08:00", "20:00"], interval_hours: 24 };

test("doses por dia: horários fixos ou intervalo", () => {
  assert.equal(dosesPerDay(med), 2);
  assert.equal(dosesPerDay({ schedule_type: "interval", interval_hours: 8 }), 3);
  assert.equal(dosesPerDay({ interval_hours: 12 }), 2);
});

test("estoque: quantidade, dias que dá e nível (ok, acabando, acabou)", () => {
  assert.equal(stockStatus({ ...med, stock_qty: null }), null);
  const ok = stockStatus({ ...med, stock_qty: "30.0", stock_unit: "comprimido", dose_qty: "1.00", stock_alert_days: 5 })!;
  assert.deepEqual([ok.level, ok.qtyLabel, ok.daysLabel, ok.days], ["ok", "30 comprimidos", "dá para cerca de 15 dias", 15]);
  const low = stockStatus({ ...med, stock_qty: 9, stock_unit: "capsula", dose_qty: 1, stock_alert_days: 5 })!;
  assert.deepEqual([low.level, low.qtyLabel, low.daysLabel], ["low", "9 cápsulas", "dá para cerca de 4 dias"]);
  assert.equal(stockStatus({ ...med, stock_qty: 1, dose_qty: 1 })!.daysLabel, "dá para menos de 1 dia");
  assert.equal(stockStatus({ ...med, stock_qty: 0.5, dose_qty: 1 })!.level, "out", "menos que uma dose");
  assert.equal(stockStatus({ ...med, stock_qty: 0 })!.daysLabel, "acabou");
  assert.equal(stockStatus({ ...med, stock_qty: 40, stock_unit: "gota", dose_qty: 20 })!.daysLabel, "dá para cerca de 1 dia");
});

test("texto da quantidade e dia em que acaba", () => {
  assert.equal(qtyText(1, "comprimido"), "1 comprimido");
  assert.equal(qtyText(2.5, "ml"), "2,5 ml");
  assert.equal(qtyText(3, "desconhecida"), "3 unidades");
  const now = new Date(2026, 11, 27, 10).getTime();
  const end = runOutDate(stockStatus({ ...med, stock_qty: 10 }), now)!;
  assert.equal(end.getDate(), 1);
  assert.equal(end.getMonth(), 0);
  assert.equal(runOutDate(stockStatus({ ...med, stock_qty: 0 }), now), null);
});

test("quantidade digitada", () => {
  assert.equal(parseQty("12"), 12);
  assert.equal(parseQty(" 2,5 "), 2.5);
  assert.equal(parseQty("0", { min: 0.1 }), null);
  assert.equal(parseQty("-3"), null);
  assert.equal(parseQty("abc"), null);
  assert.equal(parseQty("100001"), null);
});
