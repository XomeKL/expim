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
