import { describe, expect, it } from "vitest";
import {
  agencyInboxPayloadSchema,
  campaignMessagePayloadSchema,
  campaignPayloadSchema,
  proposalResponsePayloadSchema,
} from "./campaign";

const validPubkey =
  "79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798";

describe("campaign payload schemas", () => {
  it("accepts a complete campaign payload", () => {
    const result = campaignPayloadSchema.safeParse({
      schema: "satsagency.campaign",
      version: 1,
      id: "campaign-1",
      createdAt: 1_795_564_800,
      sponsor: { company: "Acme Bitcoin", contact: "hello@example.com" },
      title: "Lightning launch",
      objective: "A Bitcoin-only community activation.",
      budget: { sats: 5_000_000, fiatCurrency: "EUR" },
      allocationMode: "agency",
      communities: [
        {
          pubkey: validPubkey,
          name: "Bitcoin Community",
          channels: ["meetup"],
          status: "pending",
        },
      ],
      status: "submitted",
    });

    expect(result.success).toBe(true);
  });

  it("rejects malformed relay payloads and unknown fields", () => {
    expect(
      campaignMessagePayloadSchema.safeParse({
        schema: "satsagency.campaign-message",
        version: 1,
        campaignId: "campaign-1",
        text: "",
        sentAt: -1,
        injected: "<script>",
      }).success,
    ).toBe(false);

    expect(
      agencyInboxPayloadSchema.safeParse({
        schema: "satsagency.unknown",
        version: 1,
      }).success,
    ).toBe(false);
  });

  it("rejects invalid pubkeys, allocations and empty community lists", () => {
    const base = {
      schema: "satsagency.campaign",
      version: 1,
      id: "campaign-1",
      createdAt: 1_795_564_800,
      sponsor: { company: "Acme", contact: "hello@example.com" },
      title: "Campaign",
      objective: "Objective",
      budget: { sats: 1 },
      allocationMode: "custom",
      status: "submitted",
    };

    expect(
      campaignPayloadSchema.safeParse({ ...base, communities: [] }).success,
    ).toBe(false);
    expect(
      campaignPayloadSchema.safeParse({
        ...base,
        communities: [
          {
            pubkey: "not-a-key",
            name: "Community",
            allocation: 101,
            channels: [],
            status: "pending",
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("accepts private channel prices in a counteroffer", () => {
    expect(
      proposalResponsePayloadSchema.safeParse({
        schema: "satsagency.proposal-response",
        version: 1,
        campaignId: "campaign-1",
        proposalWrapId: "1".repeat(64),
        status: "countered",
        channelPrices: [
          { channel: "meetup", sats: 1_500_000 },
          { channel: "newsletter", sats: 500_000 },
        ],
      }).success,
    ).toBe(true);

    expect(
      proposalResponsePayloadSchema.safeParse({
        schema: "satsagency.proposal-response",
        version: 1,
        campaignId: "campaign-1",
        proposalWrapId: "1".repeat(64),
        status: "countered",
        channelPrices: [{ channel: "meetup", sats: 0 }],
      }).success,
    ).toBe(false);

    expect(
      proposalResponsePayloadSchema.safeParse({
        schema: "satsagency.proposal-response",
        version: 1,
        campaignId: "campaign-1",
        proposalWrapId: "1".repeat(64),
        status: "countered",
      }).success,
    ).toBe(false);
  });
});
