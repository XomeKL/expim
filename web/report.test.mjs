import { test } from "node:test";
import assert from "node:assert/strict";
import { ledger } from "../ledger.mjs";
import { summarize } from "./src/model.ts";
test("F3 · фильтры применяются после FIFO, склад остаётся общим", () => {
  const rows = ledger().report();
  const f = { from: "2026-12-06", to: "2026-12-06", sku: "А", market: "WB" };
  const report = summarize(rows, f);
  assert.deepEqual(report.totals, {
    amount: 1500,
    cost: 1000,
    expenses: 300,
    profit: 200,
    stock: 1000,
  });
  assert.equal(report.journal.length, 1);
  assert.equal(
    summarize(rows, { ...f, sku: "", from: "2026-12-04", to: "2026-12-04" })
      .totals.stock,
    6800,
  );
});
