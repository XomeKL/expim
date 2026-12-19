import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ledger, seed } from "./ledger.mjs";
import { demo } from "./shared/periods.mjs";

const SID_RE = /^[a-f0-9]{32}$/;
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
  }

  function prune() {
    const now = Date.now();
    for (const [id, entry] of sessions) {
      if (now - entry.lastSeen > ttlMs) sessions.delete(id);
    }
    while (sessions.size > maxSessions) {
      const oldest = sessions.keys().next().value;
      sessions.delete(oldest);
    }
  }

  function getSession(req, res) {
    prune();
    const raw = readCookie(req.headers.cookie, "expim_sid");
    let sid = SID_RE.test(raw) ? raw : "";
    let entry = sid ? sessions.get(sid) : null;
    if (!entry) {
      sid = randomBytes(16).toString("hex");
      const tPath = dataDir ? join(dataDir, `task-${sid}.sqlite`) : ":memory:";
      const dPath = dataDir ? join(dataDir, `demo-${sid}.sqlite`) : ":memory:";
      entry = {
        task: ledger(tPath),
        demo: ledger(dPath, sample),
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

  async function handle(req, res) {
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    if (req.url === "/api/health" && req.method === "GET") {
      return res.end(JSON.stringify({ ok: true }));
    }
    const match = /^\/api\/(task|demo)(\/reset)?$/.exec(req.url);
    if (!match) return res.writeHead(404).end("{}");
    const store = isolate ? getSession(req, res) : { task, demo: extended };
    const db = match[1] === "task" ? store.task : store.demo;
    try {
      if (req.method === "GET" && !match[2])
        return res.end(JSON.stringify(db.report()));
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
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
  return { task, demo: extended, handle };
}
