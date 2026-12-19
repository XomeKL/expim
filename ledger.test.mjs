import test from "node:test";
import assert from "node:assert/strict";
import { ledger, seed } from "./ledger.mjs";
test("FIFO across marketplaces and totals", () => {
  const sales = ledger()
    .report()
    .filter((r) => r.market);
  assert.deepEqual(
    sales.map((r) => r.cost),
    [1800, 1000, 1200],
  );
  assert.deepEqual(
    ["amount", "expenses", "profit"].map((k) =>
      sales.reduce((s, r) => s + r[k], 0),
    ),
    [6900, 1290, 1610],
  );
});
test("late receipt reprices both sales", () => {
  const rows = ledger().commit([
    { ...seed[0], day: "2026-12-02", qty: 2, price: 700 },
  ]);
  assert.deepEqual(
    rows.filter((r) => r.market).map((r) => r.cost),
    [1500, 700, 1200],
  );
});
test("reject sale that breaks future stock atomically", () => {
  const db = ledger();
  assert.throws(
    () => db.commit([{ ...seed[3], day: "2026-12-04" }]),
    /не хватает/,
  );
  assert.equal(db.report().length, 6);
});
