import { describe, expect, it, vi } from "vitest";
import { createCommunityProfileEvent } from "./community-events";

describe("createCommunityProfileEvent", () => {
  it("creates an addressable, searchable profile event", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_795_564_800_000);

    const event = createCommunityProfileEvent({
      schema: "satsagency.community",
      version: 1,
      pubkey: "a".repeat(64),
      name: "Bitcoin Test",
      slug: "bitcoin-test",
      summary: "A sufficiently long summary for the community profile.",
      description:
        "A sufficiently detailed description for the Bitcoin community profile.",
      languages: ["it", "en"],
      location: { city: "Milano", country: "IT" },
      categories: ["Education"],
      channels: [
        {
          id: "meetup",
          type: "meetup",
          mode: "offline",
          name: "Meetup",
          reach: 100,
          unit: "participants",
          updatedAt: 1_795_564_800,
        },
      ],
    });

    expect(event.kind).toBe(38389);
    expect(event.created_at).toBe(1_795_564_800);
    expect(event.tags).toContainEqual(["d", "profile"]);
    expect(event.tags).toContainEqual(["t", "education"]);
    expect(JSON.parse(event.content)).toMatchObject({
      pubkey: "a".repeat(64),
    });
    expect(JSON.parse(event.content)).not.toHaveProperty("verified");
  });
});
