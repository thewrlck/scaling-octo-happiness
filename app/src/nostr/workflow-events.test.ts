import { beforeEach, describe, expect, it, vi } from "vitest";
import { protocolSubjects } from "@/config/protocol";
import { siteConfig } from "@/config/site";

const mocks = vi.hoisted(() => ({
  wraps: [] as Array<{
    payload: unknown;
    recipient: string;
    subject: string;
    id: string;
  }>,
  published: [] as Array<{ id: string; recipient: string }>,
}));

vi.mock("./campaign-events", () => ({
  createCampaignGiftWrap: vi.fn(
    async (payload: unknown, _signer: unknown, recipient: string, subject: string) => {
      const wrap = {
        payload,
        recipient,
        subject,
        id: `${mocks.wraps.length + 1}`.repeat(64),
      };
      mocks.wraps.push(wrap);
      return wrap;
    },
  ),
}));

vi.mock("./publish", () => ({
  publishPrivateEvent: vi.fn(async (wrap: { id: string }, recipient: string) => {
    mocks.published.push({ id: wrap.id, recipient });
    return { accepted: 2, rejected: 0 };
  }),
}));

import { publishWorkflowEvent } from "./workflow-events";

describe("publishWorkflowEvent", () => {
  beforeEach(() => {
    mocks.wraps.length = 0;
    mocks.published.length = 0;
  });

  it("publishes one recipient event and one encrypted sender copy", async () => {
    const sponsor = "a".repeat(64);
    const result = await publishWorkflowEvent(
      { schema: "satsagency.campaign", id: "campaign-1" },
      {
        pubkey: sponsor,
        encrypt: async () => "",
        signEvent: async () => {
          throw new Error("not used");
        },
      },
      siteConfig.agencyPubkey,
      protocolSubjects.campaign,
    );

    expect(mocks.wraps).toHaveLength(2);
    expect(mocks.wraps.map((wrap) => wrap.recipient)).toEqual([
      siteConfig.agencyPubkey,
      sponsor,
    ]);
    expect(mocks.published.map((item) => item.recipient)).toEqual([
      siteConfig.agencyPubkey,
      sponsor,
    ]);
    expect(result.payload.chat).toMatchObject({
      recipientPubkey: siteConfig.agencyPubkey,
      conversationId: `satsagency:${sponsor}`,
    });
    expect(result.payload.chat.activityId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f-]{27}$/i,
    );
    expect(mocks.wraps[0].payload).toEqual(mocks.wraps[1].payload);
  });

  it("rejects direct sponsor-to-community workflow events", async () => {
    await expect(
      publishWorkflowEvent(
        { schema: "satsagency.proposal" },
        {
          pubkey: "a".repeat(64),
          encrypt: async () => "",
          signEvent: async () => {
            throw new Error("not used");
          },
        },
        "b".repeat(64),
        protocolSubjects.proposal,
      ),
    ).rejects.toThrow("WORKFLOW_RECIPIENT_NOT_ALLOWED");
  });
});
