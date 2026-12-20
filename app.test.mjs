import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "./api.mjs";
test("R2 · расширенный набор не изменяет шесть исходных операций", () => {
  const api = createApi(":memory:", ":memory:");
  const profit = (rows) => rows.reduce((s, r) => s + (r.profit || 0), 0);
  assert.equal(profit(api.task.report()), 1610);
  assert.equal(
    profit(api.demo.report().filter((r) => r.day >= "2026-12-02")),
    113001,
  );
  api.task.commit([
    { ...api.task.report()[0], day: "2026-12-02", qty: 2, price: 700 },
  ]);
  assert.equal(profit(api.task.report()), 2210);
  assert.equal(
    profit(api.demo.report().filter((r) => r.day >= "2026-12-02")),
    113001,
  );
});

test("R2 · запросы API, дефицит и независимый сброс", async () => {
  const api = createApi(":memory:", ":memory:");
  async function call(url, entry) {
    const res = {
      status: 200,
      setHeader() {},
      writeHead(s) {
        this.status = s;
        return this;
      },
      end(s) {
        this.data = JSON.parse(s);
      },
    };
    const req = {
      method: entry ? "POST" : "GET",
      headers: { "content-type": "application/json" },
      url,
      setEncoding() {},
      async *[Symbol.asyncIterator]() {
        yield JSON.stringify(entry);
      },
    };
    await api.handle(req, res);
    return res;
  }
  const start = (await call("/api/task")).data;
  const data = { ...start[3], day: "2026-12-04" };
  assert.equal((await call("/api/task", data)).status, 422);
  assert.deepEqual((await call("/api/task")).data, start);
  const demo = (await call("/api/demo")).data;
  assert.equal(
    (await call("/api/task", { ...start[0], day: "2026-12-02" })).data.length,
    7,
  );
  assert.deepEqual((await call("/api/task/reset", {})).data, start);
  assert.deepEqual((await call("/api/demo")).data, demo);
});

test("I2–I3 · изолированные сессии не влияют друг на друга и защищают от битой cookie", async () => {
  const api = createApi(":memory:", ":memory:", { isolate: true });
  async function call(url, { entry, cookie } = {}) {
    const headers = {};
    const res = {
      status: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      writeHead(s) {
        this.status = s;
        return this;
      },
      end(s) {
        this.data = JSON.parse(s);
      },
    };
    const req = {
      method: entry ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      url,
      setEncoding() {},
      async *[Symbol.asyncIterator]() {
        if (entry) yield JSON.stringify(entry);
      },
    };
    await api.handle(req, res);
    return { status: res.status, data: res.data, headers };
  }
  const a1 = await call("/api/task");
  const cookieA = a1.headers["set-cookie"]?.split(";")[0];
  assert.match(cookieA, /^expim_sid=[a-f0-9]{32}$/);
  assert.match(a1.headers["set-cookie"], /HttpOnly/);
  assert.match(a1.headers["set-cookie"], /SameSite=Lax/);

  const b1 = await call("/api/task", { cookie: "expim_sid=../evil" });
  const cookieB = b1.headers["set-cookie"]?.split(";")[0];
  assert.match(cookieB, /^expim_sid=[a-f0-9]{32}$/);
  assert.notEqual(cookieA, cookieB);

  const lateReceipt = { ...a1.data[0], day: "2026-12-02", qty: 2, price: 700 };
  const a2 = await call("/api/task", { entry: lateReceipt, cookie: cookieA });
  assert.equal(a2.data.length, 7);

  const b2 = await call("/api/task", { cookie: cookieB });
  assert.equal(b2.data.length, 6);

  await call("/api/task/reset", { entry: {}, cookie: cookieB });
  const a3 = await call("/api/task", { cookie: cookieA });
  assert.equal(a3.data.length, 7);
});

test("P1–P3 · удаление файлов сессий, Content-Type с charset, SQL-агрегат и глубокий health", async (t) => {
  const { mkdtempSync, readdirSync, rmSync, writeFileSync } = await import(
    "node:fs"
  );
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "expim-sess-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const orphan = join(dir, "task-" + "a".repeat(32) + ".sqlite");
  writeFileSync(orphan, "");

  const api = createApi("", "", { isolate: true, dataDir: dir, maxSessions: 1 });
  assert.equal(readdirSync(dir).length, 0);

  async function call(url, { entry, cookie, contentType = "application/json" } = {}) {
    const headers = {};
    const res = {
      status: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      writeHead(s) {
        this.status = s;
        return this;
      },
      end(s) {
        this.data = JSON.parse(s);
      },
    };
    const req = {
      method: entry ? "POST" : "GET",
      headers: {
        "content-type": contentType,
        ...(cookie ? { cookie } : {}),
      },
      url,
      setEncoding() {},
      async *[Symbol.asyncIterator]() {
        if (entry) yield JSON.stringify(entry);
      },
    };
    await api.handle(req, res);
    return { status: res.status, data: res.data, headers };
  }

  const health = await call("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.data, { ok: true });

  const s1 = await call("/api/task");
  const c1 = s1.headers["set-cookie"].split(";")[0];
  const posted = await call("/api/task", {
    entry: { ...s1.data[0], day: "2026-12-02", qty: 2, price: 700 },
    cookie: c1,
    contentType: "application/json; charset=utf-8",
  });
  assert.equal(posted.status, 200);
  assert.equal(posted.data.length, 7);

  const summary = await call("/api/task/summary", { cookie: c1 });
  assert.equal(summary.status, 200);
  assert.equal(summary.data.length, 3);
  assert.deepEqual(summary.data[0], {
    sku: "А",
    market: "Ozon",
    ops: 1,
    qty: 2,
    revenue: 3000,
    expenses: 550,
  });

  // Trigger LRU eviction: maxSessions=1 keeps only the newest session's 2 files
  await call("/api/task");
  const remaining = readdirSync(dir).filter((f) => f.endsWith(".sqlite"));
  assert.equal(remaining.length, 2);
});
