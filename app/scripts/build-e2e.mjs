import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const generated = resolve("src/generated/public-profiles.json");
const fixture = resolve("tests/fixtures/public-profiles.json");
const original = await readFile(generated);

let exitCode = 1;
try {
  await writeFile(generated, await readFile(fixture));
  const result = spawnSync("pnpm", ["exec", "next", "build"], {
    stdio: "inherit",
    env: { ...process.env, NEXT_PUBLIC_E2E: "1" },
  });
  exitCode = result.status ?? 1;
} finally {
  await writeFile(generated, original);
}

process.exitCode = exitCode;
