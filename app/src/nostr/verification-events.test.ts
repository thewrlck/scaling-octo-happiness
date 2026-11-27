import { describe, expect, it, vi } from "vitest";
import { createCommunityVerificationEvent } from "./verification-events";

describe("createCommunityVerificationEvent", () => {
  it("targets an exact profile event and its author", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_795_564_800_000);
    const event = createCommunityVerificationEvent({
      profileEventId: "e".repeat(64),
      communityPubkey: "a".repeat(64),
      status: "verified",
    });

    expect(event.kind).toBe(1985);
    expect(event.tags).toContainEqual(["L", "satsagency.community"]);
    expect(event.tags).toContainEqual([
      "l",
      "verified",
      "satsagency.community",
    ]);
    expect(event.tags).toContainEqual(["e", "e".repeat(64)]);
  });
});
