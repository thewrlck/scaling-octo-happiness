import { describe, expect, it } from "vitest";
import { communityProfileSchema } from "./community";

const baseProfile = {
  schema: "satsagency.community",
  version: 1,
  pubkey: "a".repeat(64),
  name: "Bitcoin Community",
  slug: "bitcoin-community",
  summary: "A valid public Bitcoin community profile.",
  description:
    "A sufficiently detailed public description for this Bitcoin-only community.",
  languages: ["en"],
  categories: ["Education"],
  channels: [
    {
      id: "website",
      type: "website",
      mode: "online",
      name: "Community website",
      reach: 100,
      unit: "visitors",
      updatedAt: 1,
    },
  ],
  verified: false,
};

describe("community profile URLs", () => {
  it("accepts HTTP(S) profile and channel URLs", () => {
    expect(
      communityProfileSchema.safeParse({
        ...baseProfile,
        website: "https://example.com",
        logo: { url: "https://cdn.example.com/logo.png" },
        channels: [
          {
            ...baseProfile.channels[0],
            url: "http://example.com/community",
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects executable and non-web URL schemes", () => {
    expect(
      communityProfileSchema.safeParse({
        ...baseProfile,
        website: "javascript:alert(1)",
      }).success,
    ).toBe(false);
    expect(
      communityProfileSchema.safeParse({
        ...baseProfile,
        logo: { url: "data:image/svg+xml,<svg></svg>" },
      }).success,
    ).toBe(false);
  });
});
