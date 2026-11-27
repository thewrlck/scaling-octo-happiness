import { createHash, randomBytes } from "node:crypto";
import {
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
  SimplePool,
} from "nostr-tools";

const relay = "ws://127.0.0.1:7000";
const blossom = "http://127.0.0.1:3002";
const secret = generateSecretKey();
const pubkey = getPublicKey(secret);
const now = Math.floor(Date.now() / 1000);
const marker = randomBytes(12).toString("hex");
const pool = new SimplePool();

async function waitForHttp(url, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return;
    } catch {
      // The first sandbox start installs app dependencies before listening.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`SANDBOX_SERVICE_TIMEOUT: ${url}`);
}

try {
  await Promise.all([
    waitForHttp("http://127.0.0.1:3000/it/"),
    waitForHttp(blossom),
  ]);

  const relayEvent = finalizeEvent(
    {
      kind: 1,
      created_at: now,
      content: `satsagency-sandbox-smoke:${marker}`,
      tags: [["t", "satsagency-sandbox-smoke"]],
    },
    secret,
  );
  await Promise.all(pool.publish([relay], relayEvent, { maxWait: 5000 }));
  const stored = await pool.get(
    [relay],
    { ids: [relayEvent.id] },
    { maxWait: 5000 },
  );
  if (stored?.id !== relayEvent.id) throw new Error("RELAY_ROUND_TRIP_FAILED");

  const body = new TextEncoder().encode(`sandbox-media:${marker}\n`);
  const hash = createHash("sha256").update(body).digest("hex");
  const authorization = finalizeEvent(
    {
      kind: 24242,
      created_at: now,
      content: "Sats Agency sandbox smoke upload",
      tags: [
        ["t", "upload"],
        ["expiration", String(now + 300)],
        ["server", "127.0.0.1"],
        ["x", hash],
      ],
    },
    secret,
  );
  const response = await fetch(`${blossom}/upload`, {
    method: "PUT",
    headers: {
      Authorization: `Nostr ${Buffer.from(
        JSON.stringify(authorization),
      ).toString("base64url")}`,
      "Content-Type": "text/plain",
      "X-SHA-256": hash,
    },
    body,
  });
  if (!response.ok) {
    throw new Error(
      `BLOSSOM_UPLOAD_FAILED_${response.status}: ${
        response.headers.get("X-Reason") ?? (await response.text())
      }`,
    );
  }
  const descriptor = await response.json();
  if (descriptor.sha256 !== hash) throw new Error("BLOSSOM_HASH_MISMATCH");
  const download = await fetch(descriptor.url);
  if (!download.ok || (await download.text()) !== new TextDecoder().decode(body)) {
    throw new Error("BLOSSOM_ROUND_TRIP_FAILED");
  }

  const app = await fetch("http://127.0.0.1:3000/it/");
  if (!app.ok || !(await app.text()).includes("SANDBOX LOCALE")) {
    throw new Error("SANDBOX_APP_NOT_READY");
  }

  console.log(`Relay round trip passed (${relayEvent.id.slice(0, 12)}…).`);
  console.log(`Blossom round trip passed (${hash.slice(0, 12)}…).`);
  console.log("Sandbox application endpoint passed.");
  console.log(`Transient smoke-test pubkey: ${pubkey}`);
} finally {
  pool.close([relay]);
}
