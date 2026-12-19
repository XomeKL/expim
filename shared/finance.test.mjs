import test from "node:test";
import assert from "node:assert/strict";
import { seed, previewOperation, calculate } from "./finance.ts";
import { ledger } from "../ledger.mjs";
const events = Object.freeze(
  seed.map((e, i) => Object.freeze({ ...e, id: i + 1 })),
);
const receipt = { ...seed[0], day: "2026-12-02", qty: 2, price: 700 };
test("K1–2: backdated preview agrees with committed FIFO and is repeatable", () => {
  const p = previewOperation(events, receipt);
  assert.deepEqual(p, previewOperation(events.toReversed(), receipt));
  assert.deepEqual(
    [
      p.before.totals.profit,
      p.after.totals.profit,
      p.before.totals.stock,
      p.after.totals.stock,
    ],
    [1610, 2210, 2800, 4800],
  );
  assert.deepEqual(
    p.changes.map((c) => [c.id, c.beforeCost, c.afterCost, c.delta]),
    [
      [4, 1800, 1500, 300],
      [5, 1000, 700, 300],
    ],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(ledger().commit([receipt]))),
    p.after.all,
  );
  assert.deepEqual(
    calculate(p.after.all.map((r) => ({ ...r, profit: 42, amount: 0 }))),
    p.after.all,
  );
});
test("K2: invalid data and later shortage reject preview without mutation", () => {
  assert.throws(() => previewOperation(events, { ...receipt, qty: 0 }), /дату/);
  assert.throws(
    () => previewOperation(events, { ...seed[3], day: "2026-12-04" }),
    /2026-12-06/,
  );
  assert.equal(calculate(events).length, 6);
});
