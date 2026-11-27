import type { EventTemplate } from "nostr-tools";
import { protocolSchemas } from "@/config/protocol";

export function createCommunityVerificationEvent(input: {
  profileEventId: string;
  communityPubkey: string;
  status: "verified" | "suspended";
}): EventTemplate {
  return {
    kind: 1985,
    created_at: Math.floor(Date.now() / 1000),
    content:
      input.status === "verified"
        ? "Identity and Bitcoin-only requirements verified by Sats Agency."
        : "Sats Agency verification suspended.",
    tags: [
      ["L", protocolSchemas.community],
      ["l", input.status, protocolSchemas.community],
      ["e", input.profileEventId],
      ["p", input.communityPubkey],
    ],
  };
}
