import { verifyEvent, type Event } from "nostr-tools";
import { siteConfig } from "@/config/site";
import { protocolSchemas } from "@/config/protocol";

export type VerificationTarget = {
  eventId: string;
  pubkey: string;
  createdAt: number;
};

export type CommunityVerificationState = VerificationTarget & {
  status: "verified" | "suspended";
  labelEventId: string;
};

export function latestCommunityVerificationStates(
  events: Event[],
  trustedPubkey: string = siteConfig.agencyPubkey,
) {
  const latest = new Map<string, CommunityVerificationState>();

  for (const event of events) {
    if (
      event.kind !== 1985 ||
      event.pubkey !== trustedPubkey ||
      !verifyEvent(event) ||
      !event.tags.some(
        ([name, value]) =>
          name === "L" && value === protocolSchemas.community,
      )
    ) {
      continue;
    }
    const status = event.tags.find(
      ([name, , namespace]) =>
        name === "l" && namespace === protocolSchemas.community,
    )?.[1];
    const eventId = event.tags.find(([name]) => name === "e")?.[1];
    const pubkey = event.tags.find(([name]) => name === "p")?.[1];
    if (
      (status !== "verified" && status !== "suspended") ||
      !eventId?.match(/^[a-f0-9]{64}$/) ||
      !pubkey?.match(/^[a-f0-9]{64}$/)
    ) {
      continue;
    }

    const current = latest.get(eventId);
    if (
      !current ||
      event.created_at > current.createdAt ||
      (event.created_at === current.createdAt &&
        event.id < current.labelEventId)
    ) {
      latest.set(eventId, {
        eventId,
        pubkey,
        createdAt: event.created_at,
        status,
        labelEventId: event.id,
      });
    }
  }

  return latest;
}

export function latestVerifiedTargets(
  events: Event[],
  trustedPubkey: string = siteConfig.agencyPubkey,
) {
  return new Map(
    [...latestCommunityVerificationStates(events, trustedPubkey)].flatMap(
      ([eventId, target]) =>
        target.status === "verified"
          ? [[eventId, target] as const]
          : [],
    ),
  );
}
