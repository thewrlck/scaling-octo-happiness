import type { Event } from "nostr-tools";
import { siteConfig } from "@/config/site";
import { chatConversationId, canChat } from "./chat";
import { createCampaignGiftWrap } from "./campaign-events";
import { publishPrivateEvent } from "./publish";

type WorkflowSigner = {
  pubkey: string;
  encrypt(pubkey: string, plaintext: string): Promise<string>;
  signEvent(event: {
    kind: number;
    created_at: number;
    tags: string[][];
    content: string;
  }): Promise<Event>;
};

type WorkflowPayload = {
  schema: string;
  chat?: {
    activityId: string;
    conversationId: string;
    recipientPubkey: string;
    createdAt: number;
  };
};

export async function publishWorkflowEvent<T extends WorkflowPayload>(
  payload: T,
  signer: WorkflowSigner,
  recipientPubkey: string,
  subject: string,
) {
  if (!canChat(signer.pubkey, recipientPubkey)) {
    throw new Error("WORKFLOW_RECIPIENT_NOT_ALLOWED");
  }
  const enriched = {
    ...payload,
    chat: {
      activityId: crypto.randomUUID(),
      conversationId: chatConversationId(
        signer.pubkey === siteConfig.agencyPubkey
          ? recipientPubkey
          : signer.pubkey,
      ),
      recipientPubkey,
      createdAt: Math.floor(Date.now() / 1000),
    },
  };
  const recipientWrap = await createCampaignGiftWrap(
    enriched,
    signer,
    recipientPubkey,
    subject,
  );
  const result = await publishPrivateEvent(recipientWrap, recipientPubkey);

  const senderCopy = await createCampaignGiftWrap(
    enriched,
    signer,
    signer.pubkey,
    subject,
  );
  void publishPrivateEvent(senderCopy, signer.pubkey).catch(() => undefined);

  return {
    payload: enriched,
    wrapId: recipientWrap.id,
    result,
  };
}
