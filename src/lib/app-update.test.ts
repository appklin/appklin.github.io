import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBuild } from "./app-update.ts";

test("formatBuild: data e hora no fuso pedido; vazio sem data", () => {
  assert.equal(formatBuild("2026-12-27T20:01:00Z", "America/Sao_Paulo"), "Versão de 27/12/2026, 17:01");
  assert.equal(formatBuild(undefined), "");
  assert.equal(formatBuild("quebrado"), "");
});
