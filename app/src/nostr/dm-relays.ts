import {
  SimplePool,
  verifyEvent,
  type Event,
  type EventTemplate,
} from "nostr-tools";
import { siteConfig } from "@/config/site";

const MAX_DM_RELAYS = 3;
const MAX_RESOLVED_DM_RELAYS = 5;

function normalizeRelay(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "wss:" && url.protocol !== "ws:") return undefined;
    url.hash = "";
    url.search = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

export function createDmRelayListEvent(relays: string[]): EventTemplate {
  const normalized = [
    ...new Set(relays.flatMap((value) => {
      const relay = normalizeRelay(value.trim());
      return relay ? [relay] : [];
    })),
  ].slice(0, MAX_DM_RELAYS);
  if (normalized.length === 0) throw new Error("INVALID_DM_RELAY_LIST");

  return {
    kind: 10050,
    created_at: Math.floor(Date.now() / 1000),
    content: "",
    tags: normalized.map((relay) => ["relay", relay]),
  };
}

export function parseDmRelayList(event: Event, pubkey: string): string[] {
  if (
    event.kind !== 10050 ||
    event.pubkey !== pubkey ||
    !verifyEvent(event)
  ) {
    return [];
  }

  return [
    ...new Set(
      event.tags.flatMap(([name, value]) => {
        if (name !== "relay" || !value) return [];
        const relay = normalizeRelay(value);
        return relay ? [relay] : [];
      }),
    ),
  ].slice(0, MAX_DM_RELAYS);
}

export function mergeDmRelays(
  advertised: readonly string[],
  fallback: readonly string[] = siteConfig.dmFallbackRelays,
) {
  return [...new Set([...advertised, ...fallback])].slice(
    0,
    MAX_RESOLVED_DM_RELAYS,
  );
}

export async function resolveDmRelays(pubkey: string): Promise<string[]> {
  if (process.env.NEXT_PUBLIC_E2E === "1") {
    return [...siteConfig.dmFallbackRelays];
  }

  const discoveryRelays = [
    ...new Set([...siteConfig.publicRelays, ...siteConfig.dmFallbackRelays]),
  ];
  const pool = new SimplePool();
  try {
    const events = await pool.querySync(
      discoveryRelays,
      { kinds: [10050], authors: [pubkey], limit: 10 },
      { maxWait: 3500 },
    );
    const newest = events
      .filter((event) => verifyEvent(event) && event.pubkey === pubkey)
      .sort(
        (a, b) =>
          b.created_at - a.created_at || a.id.localeCompare(b.id),
      )[0];
    const advertised = newest ? parseDmRelayList(newest, pubkey) : [];
    return mergeDmRelays(advertised);
  } finally {
    pool.close(discoveryRelays);
  }
}
