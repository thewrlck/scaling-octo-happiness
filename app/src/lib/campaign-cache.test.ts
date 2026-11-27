import { describe, expect, it } from "vitest";
import { parseCampaignCache } from "./campaign-cache";

describe("parseCampaignCache", () => {
  it("survives corrupt storage and drops invalid entries", () => {
    expect(parseCampaignCache("{broken")).toEqual([]);
    expect(parseCampaignCache(JSON.stringify({ not: "an array" }))).toEqual(
      [],
    );
    expect(
      parseCampaignCache(
        JSON.stringify([
          { schema: "satsagency.campaign", version: 999 },
          null,
        ]),
      ),
    ).toEqual([]);
  });
});
