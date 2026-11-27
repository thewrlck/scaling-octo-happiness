import type { Event } from "nostr-tools";
import { siteConfig } from "@/config/site";
import {
  protocolNamespace,
  protocolSchemas,
  protocolSubjects,
} from "@/config/protocol";
import { unixNow } from "@/lib/time";
import type {
  ChatMessagePayload,
  ChatReadPayload,
} from "@/schemas/chat";
import { createCampaignGiftWrap } from "./campaign-events";
import { publishPrivateEvent } from "./publish";

type ChatSigner = {
  pubkey: string;
  encrypt(pubkey: string, plaintext: string): Promise<string>;
  signEvent(event: {
    kind: number;
    created_at: number;
    tags: string[][];
    content: string;
  }): Promise<Event>;
};

export function chatConversationId(peerPubkey: string) {
  return `${protocolNamespace}:${peerPubkey}`;
}

export function canChat(viewerPubkey: string, peerPubkey: string) {
  return (
    viewerPubkey !== peerPubkey &&
    (viewerPubkey === siteConfig.agencyPubkey ||
      peerPubkey === siteConfig.agencyPubkey)
  );
}

export function chatPeer(
  viewerPubkey: string,
  senderPubkey: string,
  recipientPubkey: string,
) {
  if (senderPubkey === viewerPubkey) return recipientPubkey;
  if (recipientPubkey === viewerPubkey) return senderPubkey;
  return null;
}

export async function sendChatMessage(
  signer: ChatSigner,
  recipientPubkey: string,
  text: string,
) {
  if (!canChat(signer.pubkey, recipientPubkey)) {
    throw new Error("CHAT_RECIPIENT_NOT_ALLOWED");
  }
  const payload: ChatMessagePayload = {
    schema: protocolSchemas.chatMessage,
    version: 1,
    id: crypto.randomUUID(),
    conversationId: chatConversationId(
      signer.pubkey === siteConfig.agencyPubkey
        ? recipientPubkey
        : signer.pubkey,
    ),
    recipientPubkey,
    text: text.trim(),
    sentAt: unixNow(),
  };
  const recipientWrap = await createCampaignGiftWrap(
    payload,
    signer,
    recipientPubkey,
    protocolSubjects.chatMessage,
  );
  const recipientResult = await publishPrivateEvent(
    recipientWrap,
    recipientPubkey,
  );

  // A sender copy preserves encrypted history across reloads and devices.
  const senderCopy = await createCampaignGiftWrap(
    payload,
    signer,
    signer.pubkey,
    protocolSubjects.chatMessage,
  );
  void publishPrivateEvent(senderCopy, signer.pubkey).catch(() => undefined);

  return { payload, wrapId: recipientWrap.id, result: recipientResult };
}

export async function sendChatReadReceipt(
  signer: ChatSigner,
  recipientPubkey: string,
  input: Pick<ChatReadPayload, "conversationId" | "messageId">,
) {
  if (!canChat(signer.pubkey, recipientPubkey)) {
    throw new Error("CHAT_RECIPIENT_NOT_ALLOWED");
  }
  const payload: ChatReadPayload = {
    schema: protocolSchemas.chatRead,
    version: 1,
    ...input,
    readAt: unixNow(),
  };
  const wrap = await createCampaignGiftWrap(
    payload,
    signer,
    recipientPubkey,
    protocolSubjects.chatRead,
  );
  await publishPrivateEvent(wrap, recipientPubkey);
  return payload;
}
