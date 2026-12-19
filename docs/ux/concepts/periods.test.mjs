import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, series } from "./periods.mjs";
import { calculate, seed } from "./model.mjs";
test("P2 · исходная неделя без ложного сравнения", () => {
  const s = series(
    calculate(seed),
    "2026-12-01",
    "2026-12-07",
    "profit",
    true,
    "2026-12-01",
    "2026-12-07",
  );
  assert.equal(s.previous, null);
  assert.deepEqual(s.current, [0, 0, 0, 0, 650, 850, 1610]);
});
test("P6 · воспроизводимые продажи и смежные периоды", () => {
  const r = calculate(demo());
  assert.deepEqual(demo(), demo());
  const s = series(
    r,
    "2026-12-02",
    "2026-12-31",
    "amount",
    false,
    "2026-10-01",
    "2026-12-31",
  );
  assert.equal(s.previous.length, 30);
  assert.equal(s.before, "2026-11-02");
  assert.equal(
    s.previous.reduce((a, b) => a + b),
    r
      .filter((x) => x.market && x.day >= s.before && x.day < "2026-12-02")
      .reduce((a, b) => a + b.amount, 0),
  );
});
