import { SimplePool, verifyEvent, type Event } from "nostr-tools";
import { siteConfig } from "@/config/site";
import {
  communityProfileIdentifier,
  protocolSchemas,
} from "@/config/protocol";
import {
  communityProfileSchema,
  type CommunityProfile,
} from "@/schemas/community";
import {
  latestCommunityVerificationStates,
  latestVerifiedTargets,
} from "./community-verification";

export type ProfileCandidate = CommunityProfile & {
  eventId: string;
  createdAt: number;
};

export function latestProfileEvents(events: Event[]) {
  const latestByAuthor = new Map<string, Event>();
  for (const event of events) {
    if (
      !verifyEvent(event) ||
      !event.tags.some(
        ([name, value]) =>
          name === "d" && value === communityProfileIdentifier,
      )
    ) {
      continue;
    }
    const current = latestByAuthor.get(event.pubkey);
    if (
      !current ||
      event.created_at > current.created_at ||
      (event.created_at === current.created_at && event.id < current.id)
    ) {
      latestByAuthor.set(event.pubkey, event);
    }
  }
  return [...latestByAuthor.values()];
}

export function parseProfileEvent(
  event: Event,
  verified: boolean,
): ProfileCandidate | null {
  try {
    const content: unknown = JSON.parse(event.content);
    if (typeof content !== "object" || content === null) {
      return null;
    }
    if ("pubkey" in content && content.pubkey !== event.pubkey) {
      return null;
    }
    const parsed = communityProfileSchema.parse({
      ...content,
      pubkey: event.pubkey,
      verified,
    });
    return {
      ...parsed,
      eventId: event.id,
      createdAt: event.created_at,
    };
  } catch {
    return null;
  }
}

export async function fetchProfileCandidates(): Promise<ProfileCandidate[]> {
  const pool = new SimplePool();
  try {
    const events = await pool.querySync(
      [...siteConfig.publicRelays],
      {
        kinds: [siteConfig.communityProfileKind],
        "#d": [communityProfileIdentifier],
        limit: 500,
      },
      { maxWait: 5000 },
    );
    return latestProfileEvents(events).flatMap((event) => {
      const parsed = parseProfileEvent(event, false);
      return parsed ? [parsed] : [];
    });
  } finally {
    pool.close([...siteConfig.publicRelays]);
  }
}

export async function fetchLatestProfileForAuthor(
  pubkey: string,
): Promise<ProfileCandidate | null> {
  const pool = new SimplePool();
  try {
    const events = await pool.querySync(
      [...siteConfig.publicRelays],
      {
        kinds: [siteConfig.communityProfileKind],
        authors: [pubkey],
        "#d": [communityProfileIdentifier],
        limit: 20,
      },
      { maxWait: 5000 },
    );
    const latest = latestProfileEvents(events)[0];
    return latest ? parseProfileEvent(latest, false) : null;
  } finally {
    pool.close([...siteConfig.publicRelays]);
  }
}

export async function fetchProfileCandidateByEventId(
  eventId: string,
): Promise<ProfileCandidate | null> {
  if (!/^[a-f0-9]{64}$/.test(eventId)) return null;
  const pool = new SimplePool();
  try {
    const event = await pool.get(
      [...siteConfig.publicRelays],
      { ids: [eventId] },
      { maxWait: 5000 },
    );
    if (
      !event ||
      event.id !== eventId ||
      event.kind !== siteConfig.communityProfileKind
    ) {
      return null;
    }
    return parseProfileEvent(event, false);
  } finally {
    pool.close([...siteConfig.publicRelays]);
  }
}

export async function fetchVerifiedProfiles(): Promise<ProfileCandidate[]> {
  const pool = new SimplePool();

  try {
    const [labels, profileEvents] = await Promise.all([
      pool.querySync(
        [...siteConfig.publicRelays],
        {
          kinds: [1985],
          authors: [siteConfig.agencyPubkey],
          "#L": [protocolSchemas.community],
        },
        { maxWait: 3500 },
      ),
      pool.querySync(
        [...siteConfig.publicRelays],
        {
          kinds: [siteConfig.communityProfileKind],
          "#d": [communityProfileIdentifier],
          limit: 500,
        },
        { maxWait: 3500 },
      ),
    ]);

    const targets = latestVerifiedTargets(labels);
    return latestProfileEvents(profileEvents).flatMap((event) => {
      const target = targets.get(event.id);
      if (!target || target.pubkey !== event.pubkey) return [];
      const parsed = parseProfileEvent(event, true);
      return parsed ? [parsed] : [];
    });
  } finally {
    pool.close([...siteConfig.publicRelays]);
  }
}

export async function fetchVerifiedProfileByEventId(
  eventId: string,
): Promise<ProfileCandidate | null> {
  if (!/^[a-f0-9]{64}$/.test(eventId)) return null;
  const profiles = await fetchVerifiedProfiles();
  return profiles.find((profile) => profile.eventId === eventId) ?? null;
}

export async function fetchCommunityVerificationStates() {
  const pool = new SimplePool();
  try {
    const labels = await pool.querySync(
      [...siteConfig.publicRelays],
      {
        kinds: [1985],
        authors: [siteConfig.agencyPubkey],
        "#L": [protocolSchemas.community],
      },
      { maxWait: 3500 },
    );
    return Object.fromEntries(
      [...latestCommunityVerificationStates(labels)].map(
        ([eventId, target]) => [eventId, target.status],
      ),
    ) as Record<string, "verified" | "suspended">;
  } finally {
    pool.close([...siteConfig.publicRelays]);
  }
}
