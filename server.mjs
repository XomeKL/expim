import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { ledger, seed } from "./ledger.mjs";
const db = ledger(process.env.DB || "demo.sqlite");
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/" && req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(readFileSync("index.html"));
  }
  res.setHeader("Content-Type", "application/json");
  try {
    if (req.url === "/api" && req.method === "GET")
      return res.end(JSON.stringify(db.report()));
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      !["/api", "/reset"].includes(req.url)
    )
      return res.writeHead(400).end();
    let body = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      body += part;
      if (body.length > 4096) throw Error("Слишком большой запрос");
    }
    res.end(
      JSON.stringify(
        req.url === "/reset"
          ? db.commit(seed, true)
          : db.commit([JSON.parse(body)]),
      ),
    );
  } catch (e) {
    res.writeHead(422).end(JSON.stringify({ error: e.message }));
  }
}).listen(3141, "127.0.0.1", () => console.log("http://127.0.0.1:3141"));
