import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { ledger } from "./ledger.mjs";
import { createApi } from "./api.mjs";

async function connect(path) {
  const client = new Client({ name: "expim-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["mcp.mjs", ...(path ? ["--database", path] : [])],
    stderr: "pipe",
  });
  await client.connect(transport);
  return client;
}
const invoke = async (c, name, args = {}) =>
  c.callTool({ name, arguments: args });
const data = async (c, name, args = {}) => {
  const r = await invoke(c, name, args);
  assert.notEqual(r.isError, true, JSON.stringify(r));
  return r.structuredContent;
};

test("M1–M2 · MCP stdio report, sale, filters, pages and immutable preview", async (t) => {
  const client = await connect();
  t.after(() => client.close());
  assert.deepEqual((await client.listTools()).tools.map((x) => x.name).sort(), [
    "explain_sale",
    "get_report",
    "list_operations",
    "preview_operation",
  ]);
  const report = await data(client, "get_report");
  assert.deepEqual(report.totals, {
    amount: 6900,
    cost: 4000,
    expenses: 1290,
    profit: 1610,
    stock: 2800,
  });
  const sale = await data(client, "explain_sale", { id: 4 });
  assert.equal(sale.sale.profit, 650);
  assert.deepEqual(
    sale.sale.parts.map((x) => x.price),
    [800, 1000],
  );
  const filtered = await data(client, "get_report", { market: "WB" });
  assert.equal(filtered.totals.profit, 200);
  assert.equal(filtered.totals.stock, 2800);
  const page = await data(client, "list_operations", { limit: 2, offset: 2 });
  assert.equal(page.operations.length, 2);
  assert.equal(page.total, 6);
  const p = await data(client, "preview_operation", {
    operation: {
      day: "2026-12-02",
      sku: "А",
      qty: 2,
      price: 700,
      market: "",
      fee: 0,
      shipping: 0,
      ads: 0,
    },
  });
  assert.equal(p.after.totals.profit - p.before.totals.profit, 600);
  assert.deepEqual(
    p.changes.map((x) => x.delta),
    [300, 300],
  );
  assert.equal((await data(client, "get_report")).version, report.version);
  assert.equal((await data(client, "get_report")).totals.profit, 1610);
  const deficit = await invoke(client, "preview_operation", {
    operation: {
      day: "2026-12-04",
      sku: "А",
      qty: 2,
      price: 1500,
      market: "Ozon",
      fee: 0,
      shipping: 0,
      ads: 0,
    },
  });
  assert.equal(deficit.isError, true);
  assert.equal(
    (await invoke(client, "get_report", { from: "2026-02-31" })).isError,
    true,
  );
  assert.equal((await invoke(client, "explain_sale", { id: 1 })).isError, true);
});
test("M4–M5 · SQLite read-only explicit file, isolation and shared updates", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "expim-mcp-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const a = join(dir, "a.sqlite"),
    b = join(dir, "b.sqlite");
  ledger(a);
  ledger(b);
  const api = createApi(a, b);
  const ca = await connect(a),
    cb = await connect(b);
  t.after(async () => {
    await ca.close();
    await cb.close();
  });
  const before = await data(ca, "get_report");
  await data(ca, "preview_operation", {
    operation: {
      day: "2026-12-02",
      sku: "А",
      qty: 2,
      price: 700,
      market: "",
      fee: 0,
      shipping: 0,
      ads: 0,
    },
  });
  assert.equal((await data(ca, "get_report")).version, before.version);
  api.task.commit([
    {
      day: "2026-12-08",
      sku: "А",
      qty: 1,
      price: 1500,
      market: "WB",
      fee: 0,
      shipping: 0,
      ads: 0,
    },
  ]);
  assert.equal((await data(ca, "get_report")).totals.profit, 2110);
  assert.equal((await data(cb, "get_report")).totals.profit, 1610);
});

test("L2 · unknown SQLite is not created and writes are unavailable", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "expim-mcp-missing-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "missing.sqlite");
  await assert.rejects(connect(path));
  const { access } = await import("node:fs/promises");
  await assert.rejects(access(path));
  const client = await connect();
  t.after(() => client.close());
  await assert.rejects(invoke(client, "commit_operation", {}), /not found/);
});

test("Q2 · compact receipts, sales and conflicting inputs", async (t) => {
  const c = await connect();
  t.after(() => c.close());
  const item = { day: "2026-12-02", sku: "А", qty: 2, price: 700 };
  const preview = (operation) => data(c, "preview_operation", { operation });
  for (const operation of [item, { ...item, type: "receipt" }])
    assert.equal((await preview(operation)).after.totals.profit, 2210);
  assert.equal(
    (
      await preview({
        ...item,
        type: "sale",
        market: "WB",
        day: "2026-12-08",
        qty: 1,
        price: 1500,
      })
    ).after.totals.profit,
    2110,
  );
  for (const extra of [
    { type: "sale" },
    { type: "receipt", market: "WB" },
    { fee: 1 },
  ])
    assert.equal(
      (
        await invoke(c, "preview_operation", {
          operation: { ...item, ...extra },
        })
      ).isError,
      true,
    );
});
