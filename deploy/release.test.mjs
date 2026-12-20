import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const script = readFileSync(
  new URL("./release.sh", import.meta.url),
  "utf8",
).replace("cd /home/deploy/expim", 'cd "$PWD"');
test("Q3 · release failures retain or restore the previous image", (t) => {
  const old = "sha256:" + "1".repeat(64),
    next = "sha256:" + "2".repeat(64);
  for (const stage of ["config", "pull", "up", "health", "ok"]) {
    const cwd = mkdtempSync(join(tmpdir(), "expim-release-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const file = join(cwd, ".env");
    const env = (d) => "OTHER=keep\nEXPIM_IMAGE_DIGEST=" + d + "\n";
    writeFileSync(file, env(old));
    const mocks = `
sleep(){ :; }
docker(){
 case "$*" in
   *" config "*) [[ $stage != config ]];;
   *" pull "*) [[ $stage != pull ]];;
   *" up "*) echo up >> calls; [[ $stage != up ]] || grep -q "$old" .env;;
 esac
}
curl(){
 if grep -q "$old" .env; then echo checked >> calls; elif [[ $stage == health ]]; then return 1; fi
 echo '{"ok":true}'
}
`;
    const r = spawnSync("bash", ["-s", "--", next], {
      cwd,
      input: mocks + script,
      encoding: "utf8",
      env: { PATH: process.env.PATH, stage, old },
    });
    assert.equal(r.status, stage === "ok" ? 0 : 1, stage + r.stderr);
    assert.equal(readFileSync(file, "utf8"), env(stage === "ok" ? next : old));
    if (["up", "health"].includes(stage))
      assert.equal(
        readFileSync(join(cwd, "calls"), "utf8"),
        "up\nup\nchecked\n",
      );
  }
});
