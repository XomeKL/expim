import { test } from "node:test";
import assert from "node:assert/strict";
import { move, readOrder } from "./order.mjs";
test("L2 · перемещение не теряет элементы и не меняет исходный порядок", () => {
  const source = ["one", "two", "three"];
  assert.deepEqual(move(source, 0, 2), ["two", "three", "one"]);
  assert.deepEqual(move(source, 2, 0), ["three", "one", "two"]);
  assert.deepEqual(move(source, 0, -1), source);
  assert.deepEqual(source, ["one", "two", "three"]);
});
test("L4 · повреждённый или старый порядок заменяется исходным", () => {
  const base = { stats: ["a", "b"] };
  for (const s of ["{", "null", '{"stats":["b","b"]}', '{"stats":["a","c"]}'])
    assert.deepEqual(readOrder(s, base), base);
  assert.deepEqual(readOrder('{"stats":["b","a"]}', base), {
    stats: ["b", "a"],
  });
});
