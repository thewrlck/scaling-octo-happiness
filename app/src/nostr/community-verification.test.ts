import { describe, expect, it } from "vitest";
import { finalizeEvent, generateSecretKey } from "nostr-tools";
import {
  latestCommunityVerificationStates,
  latestVerifiedTargets,
} from "./community-verification";

describe("latestVerifiedTargets", () => {
  it("lets the newest Agency status supersede older labels", () => {
    const agencyKey = Uint8Array.from(
      Buffer.from(
        "0000000000000000000000000000000000000000000000000000000000000004",
        "hex",
      ),
    );
    const eventId = "e".repeat(64);
    const community = "a".repeat(64);
    const make = (
      status: "verified" | "suspended",
      createdAt: number,
    ) =>
      finalizeEvent(
        {
          kind: 1985,
          created_at: createdAt,
          content: "",
          tags: [
            ["L", "satsagency.community"],
            ["l", status, "satsagency.community"],
            ["e", eventId],
            ["p", community],
          ],
        },
        agencyKey,
      );

    const verified = make("verified", 1);
    expect(
      latestVerifiedTargets(
        [verified, make("suspended", 2)],
        verified.pubkey,
      ),
    ).toHaveLength(0);
    expect(
      latestCommunityVerificationStates(
        [verified, make("suspended", 2)],
        verified.pubkey,
      ).get(eventId)?.status,
    ).toBe("suspended");
    expect(
      latestVerifiedTargets(
        [make("suspended", 1), make("verified", 2)],
        verified.pubkey,
      ).get(eventId)?.pubkey,
    ).toBe(community);
  });

  it("ignores malformed and foreign labels", () => {
    const key = generateSecretKey();
    const label = finalizeEvent(
      {
        kind: 1985,
        created_at: 1,
        content: "",
        tags: [
          ["L", "satsagency.community"],
          ["l", "verified", "satsagency.community"],
          ["e", "invalid"],
          ["p", "invalid"],
        ],
      },
      key,
    );
    expect(latestVerifiedTargets([label])).toHaveLength(0);
  });

  it("uses the lower event id when labels share a timestamp", () => {
    const agencyKey = Uint8Array.from(
      Buffer.from(
        "0000000000000000000000000000000000000000000000000000000000000004",
        "hex",
      ),
    );
    const eventId = "e".repeat(64);
    const community = "a".repeat(64);
    const make = (status: "verified" | "suspended", marker: string) =>
      finalizeEvent(
        {
          kind: 1985,
          created_at: 1,
          content: marker,
          tags: [
            ["L", "satsagency.community"],
            ["l", status, "satsagency.community"],
            ["e", eventId],
            ["p", community],
          ],
        },
        agencyKey,
      );
    const verified = make("verified", "verified");
    const suspended = make("suspended", "suspended");
    const expectedVerified = verified.id < suspended.id;

    expect(
      latestVerifiedTargets(
        [verified, suspended],
        verified.pubkey,
      ).has(eventId),
    ).toBe(expectedVerified);
  });
});
