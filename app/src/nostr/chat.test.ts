import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { canChat, chatConversationId, chatPeer } from "./chat";

describe("chat policy", () => {
  const community = "a".repeat(64);
  const sponsor = "b".repeat(64);

  it("allows only conversations involving Sats Agency", () => {
    expect(canChat(siteConfig.agencyPubkey, community)).toBe(true);
    expect(canChat(sponsor, siteConfig.agencyPubkey)).toBe(true);
    expect(canChat(sponsor, community)).toBe(false);
    expect(canChat(community, community)).toBe(false);
  });

  it("uses the non-Agency identity as conversation id", () => {
    expect(chatConversationId(community)).toBe(`satsagency:${community}`);
  });

  it("derives a peer only when the viewer is a participant", () => {
    expect(chatPeer(community, siteConfig.agencyPubkey, community)).toBe(
      siteConfig.agencyPubkey,
    );
    expect(chatPeer(siteConfig.agencyPubkey, community, siteConfig.agencyPubkey))
      .toBe(community);
    expect(chatPeer(sponsor, community, siteConfig.agencyPubkey)).toBeNull();
  });
});
