import {
  finalizeEvent,
  generateSecretKey,
  getEventHash,
  nip44,
  type Event,
  type UnsignedEvent,
} from "nostr-tools";
import { siteConfig } from "@/config/site";
import { protocolSubjects } from "@/config/protocol";

type EncryptAndSign = {
  pubkey: string;
  encrypt(pubkey: string, plaintext: string): Promise<string>;
  signEvent(event: {
    kind: number;
    created_at: number;
    tags: string[][];
    content: string;
  }): Promise<Event>;
};

function randomPastTimestamp() {
  return Math.floor(Date.now() / 1000 - Math.random() * 2 * 24 * 60 * 60);
}

export async function createCampaignGiftWrap(
  payload: unknown,
  signer: EncryptAndSign,
  recipientPubkey: string = siteConfig.agencyPubkey,
  subject: string = protocolSubjects.campaign,
): Promise<Event> {
  const rumorBase: UnsignedEvent = {
    kind: 14,
    pubkey: signer.pubkey,
    created_at: Math.floor(Date.now() / 1000),
    tags: [
      ["p", recipientPubkey],
      ["subject", subject],
    ],
    content: JSON.stringify(payload),
  };
  const rumor = { ...rumorBase, id: getEventHash(rumorBase) };
  const sealedContent = await signer.encrypt(
    recipientPubkey,
    JSON.stringify(rumor),
  );
  const seal = await signer.signEvent({
    kind: 13,
    created_at: randomPastTimestamp(),
    tags: [],
    content: sealedContent,
  });

  const ephemeralKey = generateSecretKey();
  const conversationKey = nip44.v2.utils.getConversationKey(
    ephemeralKey,
    recipientPubkey,
  );
  const wrappedContent = nip44.v2.encrypt(
    JSON.stringify(seal),
    conversationKey,
  );

  return finalizeEvent(
    {
      kind: 1059,
      created_at: randomPastTimestamp(),
      tags: [["p", recipientPubkey]],
      content: wrappedContent,
    },
    ephemeralKey,
  );
}
