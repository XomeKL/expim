import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const run = (...args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
for (const file of files) {
  if (/(^|\/)\.env($|\.)|\.sqlite($|-)|\.pem$|\.key$/i.test(file))
    throw Error("Проверьте приватный файл в Git: " + file);
  if (file.endsWith(".mjs")) run("--check", file);
  if (file.endsWith(".html")) {
    const html = readFileSync(file, "utf8");
    for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/gi))
      new Script(match[1], { filename: file });
  }
  if (file.endsWith(".md")) {
    for (const [, link] of readFileSync(file, "utf8").matchAll(
      /\]\(([^)]+)\)/g,
    )) {
      if (/^(?:[a-z]+:|#)/i.test(link)) continue;
      if (
        !existsSync(
          resolve(dirname(file), decodeURIComponent(link.split("#")[0])),
        )
      )
        throw Error(file + " → отсутствует " + link);
    }
  }
}
console.log("Синтаксис, ссылки и имена файлов проверены");
run("--test");
execFileSync("npm", ["run", "build"], { stdio: "inherit" });
