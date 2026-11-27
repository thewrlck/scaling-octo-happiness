import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { nip19, SimplePool, verifyEvent } from "nostr-tools";
import {
  buildPublicSnapshot,
  buildSitemap,
  mergePublicSnapshots,
} from "./public-snapshot.mjs";
import {
  communityProfileIdentifier,
  communitySchema,
} from "./protocol-config.mjs";

const output = resolve("src/generated/public-profiles.json");
const sitemapOutput = resolve("public/sitemap.xml");
const agencyNpub =
  process.env.NEXT_PUBLIC_AGENCY_NPUB ??
  "npub100c3wkfrgvn3j0dzm2v6dmcu8w4en7d23gzyq4llnmz4fesy0z7qrhh55l";
const decodedAgency = nip19.decode(agencyNpub);
if (decodedAgency.type !== "npub" || typeof decodedAgency.data !== "string") {
  throw new Error("INVALID_AGENCY_NPUB");
}
const agency = decodedAgency.data;
const profileKind = 38389;
const relays = (
  process.env.NOSTR_RELAYS_INTERNAL ??
  process.env.NEXT_PUBLIC_NOSTR_RELAYS ??
  "wss://relay.damus.io,wss://nos.lol,wss://relay.primal.net"
)
  .split(",")
  .map((relay) => relay.trim())
  .filter(Boolean);

async function currentSnapshot() {
  try {
    return JSON.parse(await readFile(output, "utf8"));
  } catch {
    return [];
  }
}

const pool = new SimplePool();

async function writeOutputs(snapshot) {
  await mkdir(dirname(output), { recursive: true });
  await mkdir(dirname(sitemapOutput), { recursive: true });
  await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`);

  await writeFile(sitemapOutput, buildSitemap(snapshot));
}

try {
  const labels = await pool.querySync(
    relays,
    {
      kinds: [1985],
      authors: [agency],
      "#L": [communitySchema],
    },
    { maxWait: 5000 },
  );

  const profiles = await pool.querySync(
    relays,
    {
      kinds: [profileKind],
      "#d": [communityProfileIdentifier],
      limit: 500,
    },
    { maxWait: 5000 },
  );
  const fresh = buildPublicSnapshot(
    profiles.filter(verifyEvent),
    labels.filter(verifyEvent),
  );
  const parsed = mergePublicSnapshots(
    await currentSnapshot(),
    fresh,
    labels.filter(verifyEvent),
  );

  await writeOutputs(parsed);
  console.log(
    `Nostr profile snapshot: ${parsed.length} public, ${parsed.filter((profile) => profile.verified).length} verified.`,
  );
} catch (error) {
  const snapshot = await currentSnapshot();
  await writeOutputs(snapshot);
  console.warn(
    `Nostr SEO sync unavailable; preserving ${snapshot.length} cached profiles.`,
    error instanceof Error ? error.message : error,
  );
} finally {
  pool.close(relays);
}
