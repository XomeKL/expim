import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createApi } from "./api.mjs";

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3144);
const dataDir = process.env.DATA_DIR || ".";
const isolate = process.env.EXPIM_ISOLATE === "1";
const secureCookie = process.env.EXPIM_COOKIE_SECURE === "1";

const api = createApi(
  join(dataDir, "react-task.sqlite"),
  join(dataDir, "react-demo.sqlite"),
  {
    isolate,
    secureCookie,
    dataDir: isolate && process.env.DATA_DIR ? dataDir : null,
  },
);
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
};

createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (path === "/health" && req.method === "GET") {
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    const check = api.healthCheck();
    return res.writeHead(check.ok ? 200 : 500).end(JSON.stringify(check));
  }
  if (req.url.startsWith("/api/")) return api.handle(req, res);
  const file = path === "/" ? "/index.html" : path;
  if (!/^\/(index\.html|assets\/[a-zA-Z0-9_-]+\.(css|js))$/.test(file))
    return res.writeHead(404).end();
  try {
    const data = await readFile(new URL("./dist" + file, import.meta.url));
    res.setHeader("content-type", types[file.split(".").pop()]);
    res.end(data);
  } catch {
    res.writeHead(404).end("Run npm run build");
  }
}).listen(port, host, () => console.log(`http://${host}:${port}`));
