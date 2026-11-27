import { describe, expect, it } from "vitest";
import { parseCampaignDraft } from "./campaign-draft";

const pubkey = "a".repeat(64);

describe("campaign draft storage", () => {
  it("accepts a valid local draft", () => {
    const draft = {
      version: 1,
      company: "Acme",
      contact: "sponsor@example.com",
      title: "Campaign",
      objective: "A detailed campaign objective",
      budget: 1000,
      allocationMode: "custom",
      allocations: { [pubkey]: 100 },
      channelSelections: { [pubkey]: ["meetup"] },
    };
    expect(parseCampaignDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it("rejects malformed and out-of-range drafts", () => {
    expect(parseCampaignDraft("{broken")).toBeNull();
    expect(
      parseCampaignDraft(
        JSON.stringify({
          version: 1,
          company: "",
          contact: "",
          title: "",
          objective: "",
          budget: 0,
          allocationMode: "custom",
          allocations: { [pubkey]: 120 },
          channelSelections: {},
        }),
      ),
    ).toBeNull();
  });
});
