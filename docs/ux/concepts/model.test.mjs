import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, calculate } from "./model.mjs";
import { ledger, seed as origin } from "../../../ledger.mjs";
test("V2 · макеты совпадают с SQL-версией до и после старой закупки", () => {
  assert.deepEqual(seed, origin);
  const extra = { ...seed[0], day: "2026-12-02", qty: 2, price: 700 };
  const db = ledger();
  assert.deepEqual(calculate(seed), structuredClone(db.report()));
  assert.deepEqual(
    calculate([...seed, extra]),
    structuredClone(db.commit([extra])),
  );
  assert.throws(
    () => calculate([...seed, { ...seed[3], day: "2026-12-04" }]),
    /не хватает/,
  );
});
