import { describe, expect, it } from "vitest";
import {
  finalizeEvent,
  generateSecretKey,
  getEventHash,
  getPublicKey,
  nip44,
  verifyEvent,
  type UnsignedEvent,
} from "nostr-tools";
import { siteConfig } from "@/config/site";
import { createCampaignGiftWrap } from "./campaign-events";
import { unwrapPrivateMessage } from "./private-messages";

describe("createCampaignGiftWrap", () => {
  it("creates a valid NIP-59 wrap addressed only to Sats Agency", async () => {
    const senderKey = generateSecretKey();
    const senderPubkey = getPublicKey(senderKey);

    const wrapped = await createCampaignGiftWrap(
      { schema: "satsagency.campaign", version: 1, id: "test" },
      {
        pubkey: senderPubkey,
        async encrypt(pubkey, plaintext) {
          const conversationKey = nip44.v2.utils.getConversationKey(
            senderKey,
            pubkey,
          );
          return nip44.v2.encrypt(plaintext, conversationKey);
        },
        async signEvent(event) {
          return finalizeEvent(event, senderKey);
        },
      },
    );

    expect(verifyEvent(wrapped)).toBe(true);
    expect(wrapped.kind).toBe(1059);
    expect(wrapped.tags).toEqual([["p", siteConfig.agencyPubkey]]);
    expect(wrapped.pubkey).not.toBe(senderPubkey);
    expect(wrapped.content).not.toContain("satsagency.campaign");
  });

  it("can be unwrapped by the intended recipient", async () => {
    const senderKey = generateSecretKey();
    const recipientKey = generateSecretKey();
    const senderPubkey = getPublicKey(senderKey);
    const recipientPubkey = getPublicKey(recipientKey);
    const payload = { schema: "satsagency.proposal", id: "proposal-1" };

    const wrapped = await createCampaignGiftWrap(
      payload,
      {
        pubkey: senderPubkey,
        async encrypt(pubkey, plaintext) {
          return nip44.v2.encrypt(
            plaintext,
            nip44.v2.utils.getConversationKey(senderKey, pubkey),
          );
        },
        async signEvent(event) {
          return finalizeEvent(event, senderKey);
        },
      },
      recipientPubkey,
      "satsagency:proposal:v1",
    );

    const message = await unwrapPrivateMessage(
      wrapped,
      recipientPubkey,
      async (pubkey, ciphertext) =>
        nip44.v2.decrypt(
          ciphertext,
          nip44.v2.utils.getConversationKey(recipientKey, pubkey),
        ),
    );

    expect(message.sender).toBe(senderPubkey);
    expect(message.subject).toBe("satsagency:proposal:v1");
    expect(message.payload).toEqual(payload);
  });

  it("rejects a signed seal whose rumor names another recipient", async () => {
    const senderKey = generateSecretKey();
    const recipientKey = generateSecretKey();
    const senderPubkey = getPublicKey(senderKey);
    const recipientPubkey = getPublicKey(recipientKey);
    const otherRecipient = getPublicKey(generateSecretKey());
    const wrapped = await createCampaignGiftWrap(
      { schema: "satsagency.proposal", id: "proposal-2" },
      {
        pubkey: senderPubkey,
        async encrypt(pubkey, plaintext) {
          return nip44.v2.encrypt(
            plaintext,
            nip44.v2.utils.getConversationKey(senderKey, pubkey),
          );
        },
        async signEvent(event) {
          return finalizeEvent(event, senderKey);
        },
      },
      recipientPubkey,
      "satsagency:proposal:v1",
    );

    const outerKey = nip44.v2.utils.getConversationKey(
      recipientKey,
      wrapped.pubkey,
    );
    const originalSeal = JSON.parse(
      nip44.v2.decrypt(wrapped.content, outerKey),
    );
    const sealKey = nip44.v2.utils.getConversationKey(
      recipientKey,
      originalSeal.pubkey,
    );
    const rumor = JSON.parse(
      nip44.v2.decrypt(originalSeal.content, sealKey),
    ) as UnsignedEvent & { id: string };
    const alteredBase: UnsignedEvent = {
      ...rumor,
      tags: rumor.tags.map((tag) =>
        tag[0] === "p" ? ["p", otherRecipient] : tag,
      ),
    };
    const alteredRumor = {
      ...alteredBase,
      id: getEventHash(alteredBase),
    };
    const alteredSeal = finalizeEvent(
      {
        kind: 13,
        created_at: originalSeal.created_at,
        tags: [],
        content: nip44.v2.encrypt(JSON.stringify(alteredRumor), sealKey),
      },
      senderKey,
    );
    const ephemeralKey = generateSecretKey();
    const malformedWrap = finalizeEvent(
      {
        kind: 1059,
        created_at: wrapped.created_at,
        tags: [["p", recipientPubkey]],
        content: nip44.v2.encrypt(
          JSON.stringify(alteredSeal),
          nip44.v2.utils.getConversationKey(
            ephemeralKey,
            recipientPubkey,
          ),
        ),
      },
      ephemeralKey,
    );

    await expect(
      unwrapPrivateMessage(
        malformedWrap,
        recipientPubkey,
        async (pubkey, ciphertext) =>
          nip44.v2.decrypt(
            ciphertext,
            nip44.v2.utils.getConversationKey(recipientKey, pubkey),
          ),
      ),
    ).rejects.toThrow("INVALID_RUMOR");
  });
});
