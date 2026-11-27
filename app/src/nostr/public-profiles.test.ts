import { describe, expect, it } from "vitest";
import {
  finalizeEvent,
  generateSecretKey,
  type Event,
} from "nostr-tools";
import {
  latestProfileEvents,
  parseProfileEvent,
} from "./public-profiles";

const key = generateSecretKey();

function profileEvent(createdAt: number, overrides: Record<string, unknown> = {}) {
  const unsigned = finalizeEvent(
    {
      kind: 38389,
      created_at: createdAt,
      tags: [["d", "profile"]],
      content: "",
    },
    key,
  );
  return finalizeEvent(
    {
      kind: 38389,
      created_at: createdAt,
      tags: [["d", "profile"]],
      content: JSON.stringify({
        schema: "satsagency.community",
        version: 1,
        pubkey: unsigned.pubkey,
        name: "Bitcoin Italia",
        slug: "bitcoin-italia",
        summary: "Una community Bitcoin italiana indipendente.",
        description:
          "Una community Bitcoin-only italiana con incontri e formazione aperta.",
        languages: ["it"],
        categories: ["education"],
        channels: [
          {
            id: "meetup",
            type: "meetup",
            mode: "offline",
            name: "Meetup mensile",
            reach: 120,
            unit: "persone",
            updatedAt: 1,
          },
        ],
        ...overrides,
      }),
    },
    key,
  );
}

describe("public profile relay resolution", () => {
  it("keeps only the newest replaceable profile per author", () => {
    const oldProfile = profileEvent(1, { slug: "old-profile" });
    const currentProfile = profileEvent(2);

    expect(
      latestProfileEvents([oldProfile, currentProfile]).map(
        (event) => event.id,
      ),
    ).toEqual([currentProfile.id]);
  });

  it("rejects invalid signatures and pubkey impersonation", () => {
    const valid = profileEvent(1);
    const tampered = {
      ...JSON.parse(JSON.stringify(valid)),
      content: `${valid.content} `,
    } as Event;
    const impersonating = profileEvent(2, { pubkey: "c".repeat(64) });

    expect(latestProfileEvents([tampered])).toEqual([]);
    expect(parseProfileEvent(impersonating, false)).toBeNull();
  });

  it("preserves exact verification state in parsed output", () => {
    expect(parseProfileEvent(profileEvent(1), true)).toMatchObject({
      verified: true,
      slug: "bitcoin-italia",
    });
  });

  it("recovers legacy app events that omitted the redundant content pubkey", () => {
    const legacy = profileEvent(1, { pubkey: undefined });
    expect(parseProfileEvent(legacy, false)).toMatchObject({
      pubkey: legacy.pubkey,
      slug: "bitcoin-italia",
    });
  });
});
