import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { ledger, seed } from "./ledger.mjs";
import { demo } from "./shared/periods.mjs";

const SID_RE = /^[a-f0-9]{32}$/;
const ORPHAN_RE = /^(task|demo)-[a-f0-9]{32}\.sqlite(-wal|-shm)?$/;
const MAX_SESSIONS = 100;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_OPS = 500;

function readCookie(header, name) {
  if (!header) return "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=").trim();
  }
  return "";
}

function removeSqliteFiles(file) {
  if (!file || file === ":memory:") return;
  for (const suffix of ["", "-wal", "-shm"]) {
    rmSync(file + suffix, { force: true });
  }
}

function mediaType(header) {
  return (header || "").split(";")[0].trim().toLowerCase();
}

export function createApi(
  taskFile = "react-task.sqlite",
  demoFile = "react-demo.sqlite",
  {
    isolate = false,
    secureCookie = false,
    dataDir = null,
    maxSessions = MAX_SESSIONS,
    ttlMs = SESSION_TTL_MS,
    maxOps = MAX_OPS,
  } = {},
) {
  const sample = demo();
  const task = isolate ? null : ledger(taskFile);
  const extended = isolate ? null : ledger(demoFile, sample);
  const sessions = new Map();

  if (isolate && dataDir) {
    mkdirSync(dataDir, { recursive: true });
    for (const name of readdirSync(dataDir)) {
      if (ORPHAN_RE.test(name)) {
        rmSync(join(dataDir, name), { force: true });
      }
    }
  }

  function evict(sid, entry) {
    sessions.delete(sid);
    try {
      entry.task.close();
    } catch {}
    try {
      entry.demo.close();
    } catch {}
    removeSqliteFiles(entry.taskPath);
    removeSqliteFiles(entry.demoPath);
  }

  function prune(reserve = 0) {
    const now = Date.now();
    for (const [id, entry] of sessions) {
      if (now - entry.lastSeen > ttlMs) evict(id, entry);
    }
    while (sessions.size > Math.max(0, maxSessions - reserve)) {
      const [oldestId, oldestEntry] = sessions.entries().next().value;
      evict(oldestId, oldestEntry);
    }
  }

  function getSession(req, res) {
    const raw = readCookie(req.headers.cookie, "expim_sid");
    let sid = SID_RE.test(raw) ? raw : "";
    let entry = sid ? sessions.get(sid) : null;
    if (!entry) {
      prune(1);
      sid = randomBytes(16).toString("hex");
      const taskPath = dataDir ? join(dataDir, `task-${sid}.sqlite`) : ":memory:";
      const demoPath = dataDir ? join(dataDir, `demo-${sid}.sqlite`) : ":memory:";
      entry = {
        task: ledger(taskPath),
        demo: ledger(demoPath, sample),
        taskPath,
        demoPath,
        lastSeen: Date.now(),
      };
      sessions.set(sid, entry);
      const cookie = [
        `expim_sid=${sid}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${Math.floor(ttlMs / 1000)}`,
        ...(secureCookie ? ["Secure"] : []),
      ].join("; ");
      res.setHeader("Set-Cookie", cookie);
    } else {
      entry.lastSeen = Date.now();
      sessions.delete(sid);
      sessions.set(sid, entry);
    }
    return entry;
  }

  function healthCheck() {
    const probe = ledger(":memory:");
    try {
      const rows = probe.report();
      const profit = rows.reduce((s, r) => s + (r.profit || 0), 0);
      const sqlRows = probe.summary();
      return { ok: rows.length === 6 && profit === 1610 && sqlRows.length === 3 };
    } finally {
      probe.close();
    }
  }

  async function handle(req, res) {
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    if (req.url === "/api/health" && req.method === "GET") {
      const check = healthCheck();
      return res.writeHead(check.ok ? 200 : 500).end(JSON.stringify(check));
    }
    const match = /^\/api\/(task|demo)(\/reset|\/summary)?$/.exec(req.url);
    if (!match) return res.writeHead(404).end("{}");
    const store = isolate ? getSession(req, res) : { task, demo: extended };
    const db = match[1] === "task" ? store.task : store.demo;
    try {
      if (req.method === "GET" && match[2] === "/summary")
        return res.end(JSON.stringify(db.summary()));
      if (req.method === "GET" && !match[2])
        return res.end(JSON.stringify(db.report()));
      if (
        req.method !== "POST" ||
        match[2] === "/summary" ||
        mediaType(req.headers["content-type"]) !== "application/json"
      )
        return res.writeHead(405).end("{}");
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 4096) throw Error("Слишком большой запрос");
      }
      if (!match[2] && isolate && db.report().length >= maxOps) {
        throw Error("Достигнут лимит операций демо-сессии");
      }
      const rows = match[2]
        ? db.commit(match[1] === "task" ? seed : sample, true)
        : db.commit([JSON.parse(body)]);
      res.end(JSON.stringify(rows));
    } catch (e) {
      res.writeHead(422).end(JSON.stringify({ error: e.message }));
    }
  }
  return { task, demo: extended, handle, healthCheck, prune };
}
