import { beforeEach, describe, expect, it } from "vitest";
import {
  readCommunityResponses,
  readForwardedProposals,
  saveCommunityResponse,
  saveForwardedProposal,
} from "./workflow-cache";

describe("workflow cache", () => {
  beforeEach(() => window.localStorage.clear());

  it("persists proposal responses by gift-wrap id", () => {
    const wrapId = "a".repeat(64);
    saveCommunityResponse(wrapId, "accepted");
    expect(readCommunityResponses()).toEqual({ [wrapId]: "accepted" });
  });

  it("deduplicates forwarded campaign-community keys", () => {
    const key = `campaign:${"b".repeat(64)}`;
    saveForwardedProposal(key);
    saveForwardedProposal(key);
    expect(readForwardedProposals()).toEqual([key]);
  });

  it("ignores malformed cached values", () => {
    window.localStorage.setItem(
      "satsagency-community-responses",
      JSON.stringify({ invalid: "accepted" }),
    );
    expect(readCommunityResponses()).toEqual({});
  });
});
