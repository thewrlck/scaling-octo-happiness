// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildPublicSnapshot,
  buildSitemap,
  mergePublicSnapshots,
} from "./public-snapshot.mjs";

const community = "a".repeat(64);

function profileEvent({
  id,
  createdAt,
  slug = "bitcoin-italia",
  pubkey = community,
  contentPubkey = pubkey,
}) {
  return {
    id,
    pubkey,
    created_at: createdAt,
    tags: [["d", "profile"]],
    content: JSON.stringify({
      schema: "satsagency.community",
      version: 1,
      pubkey: contentPubkey,
      name: "Bitcoin Italia",
      slug,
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
    }),
  };
}

function label({ id, target, status, createdAt }) {
  return {
    id,
    pubkey: "b".repeat(64),
    created_at: createdAt,
    tags: [
      ["L", "satsagency.community"],
      ["l", status, "satsagency.community"],
      ["e", target],
      ["p", community],
    ],
    content: "",
  };
}

describe("public profile snapshot", () => {
  it("publishes every latest valid profile but verifies only the exact event", () => {
    const oldId = "1".repeat(64);
    const currentId = "2".repeat(64);
    const snapshot = buildPublicSnapshot(
      [
        profileEvent({ id: oldId, createdAt: 1, slug: "old-profile" }),
        profileEvent({ id: currentId, createdAt: 2 }),
      ],
      [
        label({
          id: "3".repeat(64),
          target: oldId,
          status: "verified",
          createdAt: 3,
        }),
      ],
    );

    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]).toMatchObject({
      eventId: currentId,
      slug: "bitcoin-italia",
      verified: false,
    });
  });

  it("lets a newer suspension supersede verification", () => {
    const eventId = "4".repeat(64);
    const snapshot = buildPublicSnapshot(
      [profileEvent({ id: eventId, createdAt: 1 })],
      [
        label({
          id: "5".repeat(64),
          target: eventId,
          status: "verified",
          createdAt: 2,
        }),
        label({
          id: "6".repeat(64),
          target: eventId,
          status: "suspended",
          createdAt: 3,
        }),
      ],
    );

    expect(snapshot[0]?.verified).toBe(false);
  });

  it("rejects malformed profiles and pubkey impersonation", () => {
    const invalid = profileEvent({
      id: "7".repeat(64),
      createdAt: 1,
      contentPubkey: "c".repeat(64),
    });
    expect(buildPublicSnapshot([invalid], [])).toEqual([]);
  });

  it("recovers legacy app events without a content pubkey", () => {
    const event = profileEvent({
      id: "d".repeat(64),
      createdAt: 1,
      contentPubkey: undefined,
    });
    expect(buildPublicSnapshot([event], [])[0]).toMatchObject({
      pubkey: community,
      slug: "bitcoin-italia",
    });
  });

  it("rejects non-web URLs from public relay content", () => {
    const event = profileEvent({
      id: "f".repeat(64),
      createdAt: 1,
    });
    const content = JSON.parse(event.content);
    event.content = JSON.stringify({
      ...content,
      website: "javascript:alert(1)",
    });
    expect(buildPublicSnapshot([event], [])).toEqual([]);
  });

  it("adds only verified profiles to the sitemap", () => {
    const verified = {
      ...profileEvent({ id: "8".repeat(64), createdAt: 1 }),
      verified: true,
      slug: "bitcoin-italia",
    };
    const sitemap = buildSitemap([
      verified,
      { ...verified, verified: false, slug: "hidden-community" },
    ]);

    expect(sitemap).toContain(
      "/it/community/bitcoin-italia-aaaaaaaa/",
    );
    expect(sitemap).toContain(
      "/en/community/bitcoin-italia-aaaaaaaa/",
    );
    expect(sitemap).not.toContain("hidden-community");
    expect(sitemap).not.toContain("/dashboard/");
  });

  it("preserves cached profiles when relays return only a partial snapshot", () => {
    const cached = [
      {
        pubkey: community,
        eventId: "9".repeat(64),
        slug: "bitcoin-italia",
        verified: true,
      },
    ];
    expect(mergePublicSnapshots(cached, [], [])).toEqual(cached);
  });

  it("applies a suspension even when the profile relay is unavailable", () => {
    const eventId = "a".repeat(64);
    const cached = [
      {
        pubkey: community,
        eventId,
        slug: "bitcoin-italia",
        verified: true,
      },
    ];
    const merged = mergePublicSnapshots(cached, [], [
      label({
        id: "b".repeat(64),
        target: eventId,
        status: "suspended",
        createdAt: 2,
      }),
    ]);
    expect(merged[0]?.verified).toBe(false);
  });

  it("replaces a cached profile when a newer event is fetched", () => {
    const oldId = "c".repeat(64);
    const newId = "d".repeat(64);
    const oldProfile = {
      pubkey: community,
      eventId: oldId,
      slug: "old-profile",
      verified: true,
    };
    const fresh = buildPublicSnapshot(
      [profileEvent({ id: newId, createdAt: 2 })],
      [],
    );
    const merged = mergePublicSnapshots([oldProfile], fresh, []);

    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      eventId: newId,
      slug: "bitcoin-italia",
      verified: false,
    });
  });
});
