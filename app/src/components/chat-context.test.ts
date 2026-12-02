import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import type { WorkflowActivity } from "./chat-context";
import { workflowActivityPeer } from "./chat-context";

const community = "a".repeat(64);

describe("workflowActivityPeer", () => {
  it("reads legacy incoming activities without chat metadata", () => {
    const activity = {
      wrapId: "1".repeat(64),
      sender: siteConfig.agencyPubkey,
      recipient: community,
      subject: "satsagency:proposal:v1",
      createdAt: 1,
      payload: {
        schema: "satsagency.proposal",
        version: 1,
        campaignId: "campaign-1",
        title: "Campaign",
        objective: "Objective",
        budget: { sats: 1 },
        community: {
          pubkey: community,
          name: "Community",
          channels: ["meetup"],
        },
        sponsor: { disclosed: false },
        status: "contacted",
      },
    } as WorkflowActivity;

    expect(workflowActivityPeer(activity, community)).toBe(
      siteConfig.agencyPubkey,
    );
  });

  it("recovers peers from legacy sender copies where possible", () => {
    const communityCopy = {
      wrapId: "2".repeat(64),
      sender: community,
      recipient: community,
      subject: "satsagency:proposal-response:v1",
      createdAt: 2,
      payload: {
        schema: "satsagency.proposal-response",
        version: 1,
        campaignId: "campaign-1",
        proposalWrapId: "3".repeat(64),
        status: "accepted",
      },
    } as WorkflowActivity;
    const agencyCopy = {
      wrapId: "4".repeat(64),
      sender: siteConfig.agencyPubkey,
      recipient: siteConfig.agencyPubkey,
      subject: "satsagency:proposal:v1",
      createdAt: 3,
      payload: {
        schema: "satsagency.proposal",
        version: 1,
        campaignId: "campaign-1",
        title: "Campaign",
        objective: "Objective",
        budget: { sats: 1 },
        community: {
          pubkey: community,
          name: "Community",
          channels: ["meetup"],
        },
        sponsor: { disclosed: false },
        status: "contacted",
      },
    } as WorkflowActivity;

    expect(workflowActivityPeer(communityCopy, community)).toBe(
      siteConfig.agencyPubkey,
    );
    expect(
      workflowActivityPeer(agencyCopy, siteConfig.agencyPubkey),
    ).toBe(community);
  });
});
