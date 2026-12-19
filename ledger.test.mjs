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

test("F2 · первая продажа списывает обе партии и все расходы", () => {
  const sale = ledger().report().find((row) => row.market);
  assert.deepEqual(sale.parts.map(({id,used,price}) => [id,used,price]), [[1,1,800],[2,1,1000]]);
  assert.deepEqual([sale.fee,sale.shipping,sale.ads,sale.profit], [300,100,150,650]);
});

test("F6 · продажа последней А сохраняется после повторного открытия", async (t) => {
  const {mkdtempSync, rmSync} = await import("node:fs");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(),"expim-"));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const file = join(dir,"ledger.sqlite");
  ledger(file).commit([{...seed[4], day:"2026-12-08",fee:0,shipping:0,ads:0}]);
  const rows = ledger(file).report();
  assert.equal(rows.reduce((sum,r) => sum+(r.profit ?? 0),0),2110);
  assert.equal(rows.filter(r=>r.sku==="А").reduce((n,r)=>n+(r.market?-1:1)*r.qty,0),0);
});
