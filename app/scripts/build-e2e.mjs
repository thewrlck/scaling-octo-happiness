import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { nip19 } from "nostr-tools";

const generated = resolve("src/generated/public-profiles.json");
const fixture = resolve("tests/fixtures/public-profiles.json");
const original = await readFile(generated);
const testAgencyNpub = nip19.npubEncode(
  "7bf11759234327193da2da99a6ef1c3bab99f9aa8a044057ff9ec554e60478bc",
);

let exitCode = 1;
try {
  await writeFile(generated, await readFile(fixture));
  const result = spawnSync("pnpm", ["exec", "next", "build"], {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_E2E: "1",
      NEXT_PUBLIC_AGENCY_NPUB: testAgencyNpub,
    },
  });
  exitCode = result.status ?? 1;
} finally {
  await writeFile(generated, original);
}

process.exitCode = exitCode;
