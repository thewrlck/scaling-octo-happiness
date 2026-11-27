import { describe, expect, it } from "vitest";
import { demoCommunities } from "@/fixtures/communities";
import {
  parseCampaignSelection,
  serializeCampaignSelection,
} from "./campaign-selection";

describe("campaign selection storage", () => {
  it("round trips the exact selected community profiles", () => {
    const selected = demoCommunities.slice(0, 2);
    expect(
      parseCampaignSelection(serializeCampaignSelection(selected)),
    ).toEqual(selected);
  });

  it("rejects legacy pubkey-only and malformed selections", () => {
    expect(
      parseCampaignSelection(JSON.stringify([demoCommunities[0].pubkey])),
    ).toEqual([]);
    expect(parseCampaignSelection("{broken")).toEqual([]);
  });
});
