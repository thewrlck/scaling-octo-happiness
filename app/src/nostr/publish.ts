import { SimplePool, type Event } from "nostr-tools";
import { resolveDmRelays } from "./dm-relays";

export type PublishResult = {
  accepted: number;
  rejected: number;
};

export async function publishToRelays(
  event: Event,
  relays: readonly string[],
): Promise<PublishResult> {
  if (relays.length === 0) throw new Error("NO_RELAYS_CONFIGURED");
  if (process.env.NEXT_PUBLIC_E2E === "1") {
    return { accepted: relays.length, rejected: 0 };
  }

  const pool = new SimplePool();
  try {
    const outcomes = await Promise.allSettled(
      pool.publish([...relays], event, { maxWait: 5000 }),
    );
    const result = {
      accepted: outcomes.filter((item) => item.status === "fulfilled").length,
      rejected: outcomes.filter((item) => item.status === "rejected").length,
    };
    if (result.accepted === 0) throw new Error("RELAY_PUBLISH_FAILED");
    return result;
  } finally {
    pool.close([...relays]);
  }
}

export async function publishPrivateEvent(event: Event, recipient: string) {
  return publishToRelays(event, await resolveDmRelays(recipient));
}
