import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createApi } from "./api.mjs";
const api = createApi();
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
};
createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) return api.handle(req, res);
  const path = req.url.split("?")[0];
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
}).listen(3144, "127.0.0.1", () => console.log("http://127.0.0.1:3144"));
