import { ledger, seed } from "./ledger.mjs";
import { demo } from "./shared/periods.mjs";

export function createApi(
  taskFile = "react-task.sqlite",
  demoFile = "react-demo.sqlite",
) {
  const task = ledger(taskFile),
    sample = demo(),
    extended = ledger(demoFile, sample);
  async function handle(req, res) {
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    const match = /^\/api\/(task|demo)(\/reset)?$/.exec(req.url);
    if (!match) return res.writeHead(404).end("{}");
    const db = match[1] === "task" ? task : extended;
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
      const rows = match[2]
        ? db.commit(db === task ? seed : sample, true)
        : db.commit([JSON.parse(body)]);
      res.end(JSON.stringify(rows));
    } catch (e) {
      res.writeHead(422).end(JSON.stringify({ error: e.message }));
    }
  }
  return { task, demo: extended, handle };
}
