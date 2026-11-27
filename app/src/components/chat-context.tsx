"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { siteConfig } from "@/config/site";
import {
  protocolNamespace,
  protocolSchemas,
  protocolSubjects,
} from "@/config/protocol";
import {
  canChat,
  chatConversationId,
  chatPeer,
  sendChatMessage,
  sendChatReadReceipt,
} from "@/nostr/chat";
import {
  fetchInboxMessages,
  subscribeInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import { useSigner } from "@/nostr/signer-context";
import {
  chatInboxPayloadSchema,
  type ChatInboxPayload,
  type ChatMessagePayload,
  type ChatReadPayload,
} from "@/schemas/chat";

type ChatMessage = PrivateMessage<ChatMessagePayload>;
type ChatReceipt = PrivateMessage<ChatReadPayload>;

type ChatContextValue = {
  messages: ChatMessage[];
  receipts: ChatReceipt[];
  unreadCount: number;
  readIds: Set<string>;
  sending: boolean;
  dockOpen: boolean;
  preferredPeer?: string;
  openChat(peerPubkey?: string): void;
  closeChat(): void;
  send(peerPubkey: string, text: string): Promise<void>;
  markConversationRead(conversationId: string): Promise<void>;
  requestNotifications(): Promise<NotificationPermission | "unsupported">;
};

const ChatContext = createContext<ChatContextValue | null>(null);

function storageKey(pubkey: string) {
  return `${protocolNamespace}-chat-read:${pubkey}`;
}

function readStoredIds(pubkey: string) {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(storageKey(pubkey)) ?? "[]",
    );
    return new Set<string>(
      Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [],
    );
  } catch {
    return new Set<string>();
  }
}

function isAllowedMessage(
  message: PrivateMessage<ChatInboxPayload>,
  viewerPubkey: string,
) {
  if (message.payload.schema === protocolSchemas.chatMessage) {
    const peer = chatPeer(
      viewerPubkey,
      message.sender,
      message.payload.recipientPubkey,
    );
    return (
      message.subject === protocolSubjects.chatMessage &&
      peer !== null &&
      canChat(viewerPubkey, peer) &&
      message.payload.conversationId ===
        chatConversationId(
          viewerPubkey === siteConfig.agencyPubkey ? peer : viewerPubkey,
        )
    );
  }
  return (
    message.subject === protocolSubjects.chatRead &&
    message.sender !== viewerPubkey &&
    canChat(viewerPubkey, message.sender) &&
    message.payload.conversationId ===
      chatConversationId(
        viewerPubkey === siteConfig.agencyPubkey
          ? message.sender
          : viewerPubkey,
      )
  );
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const signer = useSigner();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [receipts, setReceipts] = useState<ChatReceipt[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [preferredPeer, setPreferredPeer] = useState<string>();

  const addInboxMessage = useCallback(
    (
      message: PrivateMessage<ChatInboxPayload>,
      notify: boolean,
      viewerPubkey: string,
    ) => {
      if (!isAllowedMessage(message, viewerPubkey)) return;
      if (message.payload.schema === protocolSchemas.chatMessage) {
        const chatMessage = message as ChatMessage;
        setMessages((current) =>
          current.some((item) => item.payload.id === chatMessage.payload.id)
            ? current
            : [...current, chatMessage].sort(
                (a, b) => a.payload.sentAt - b.payload.sentAt,
              ),
        );
        if (
          notify &&
          message.sender !== viewerPubkey &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const sender =
            message.sender === siteConfig.agencyPubkey
              ? "Sats Agency"
              : `${message.sender.slice(0, 10)}…`;
          new Notification("Nuovo messaggio privato", {
            body: `Mittente: ${sender}`,
            tag: message.payload.conversationId,
          });
        }
      } else {
        setReceipts((current) =>
          current.some((item) => item.wrapId === message.wrapId)
            ? current
            : [...current, message as ChatReceipt],
        );
      }
    },
    [],
  );

  useEffect(() => {
    const viewerPubkey = signer.session?.pubkey;
    if (!viewerPubkey || signer.session?.type === "nip55") {
      queueMicrotask(() => {
        setMessages([]);
        setReceipts([]);
        setReadIds(new Set());
      });
      return;
    }
    let disposed = false;
    let closeSubscription: (() => void) | undefined;
    queueMicrotask(() => setReadIds(readStoredIds(viewerPubkey)));

    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-chat") ?? "{}",
      ) as {
        messages?: Array<PrivateMessage<ChatInboxPayload>>;
      };
      queueMicrotask(() => {
        for (const message of fixture.messages ?? []) {
          addInboxMessage(message, false, viewerPubkey);
        }
      });
      return;
    }

    void fetchInboxMessages(
      viewerPubkey,
      signer.decrypt,
      (payload) => chatInboxPayloadSchema.parse(payload),
    )
      .then((items) => {
        if (disposed) return;
        for (const message of items) {
          addInboxMessage(message, false, viewerPubkey);
        }
      })
      .catch(() => undefined);

    void subscribeInboxMessages(
      viewerPubkey,
      signer.decrypt,
      (payload) => chatInboxPayloadSchema.parse(payload),
      (message, live) => {
        if (!disposed) addInboxMessage(message, live, viewerPubkey);
      },
    ).then((close) => {
      if (disposed) close();
      else closeSubscription = close;
    });

    return () => {
      disposed = true;
      closeSubscription?.();
    };
  }, [
    addInboxMessage,
    signer.decrypt,
    signer.session?.pubkey,
    signer.session?.type,
  ]);

  const send = useCallback(
    async (peerPubkey: string, text: string) => {
      if (!signer.session || signer.session.type === "nip55") {
        throw new Error("CHAT_SIGNER_REQUIRED");
      }
      setSending(true);
      try {
        const sent = await sendChatMessage(
          {
            pubkey: signer.session.pubkey,
            encrypt: signer.encrypt,
            signEvent: signer.signEvent,
          },
          peerPubkey,
          text,
        );
        const local: ChatMessage = {
          wrapId: sent.wrapId,
          sender: signer.session.pubkey,
          recipient: peerPubkey,
          subject: protocolSubjects.chatMessage,
          createdAt: sent.payload.sentAt,
          payload: sent.payload,
        };
        setMessages((current) =>
          current.some((item) => item.payload.id === sent.payload.id)
            ? current
            : [...current, local],
        );
      } finally {
        setSending(false);
      }
    },
    [
      signer.encrypt,
      signer.session,
      signer.signEvent,
    ],
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!signer.session || signer.session.type === "nip55") return;
      const unread = messages.filter(
        (message) =>
          message.sender !== signer.session?.pubkey &&
          message.payload.conversationId === conversationId &&
          !readIds.has(message.payload.id),
      );
      if (unread.length === 0) return;

      const next = new Set(readIds);
      for (const message of unread) next.add(message.payload.id);
      setReadIds(next);
      window.localStorage.setItem(
        storageKey(signer.session.pubkey),
        JSON.stringify([...next]),
      );
      await Promise.allSettled(
        unread.map((message) =>
          sendChatReadReceipt(
            {
              pubkey: signer.session!.pubkey,
              encrypt: signer.encrypt,
              signEvent: signer.signEvent,
            },
            message.sender,
            {
              conversationId,
              messageId: message.payload.id,
            },
          ),
        ),
      );
    },
    [
      messages,
      readIds,
      signer.encrypt,
      signer.session,
      signer.signEvent,
    ],
  );

  const unreadCount = useMemo(
    () =>
      messages.filter(
        (message) =>
          message.sender !== signer.session?.pubkey &&
          !readIds.has(message.payload.id),
      ).length,
    [messages, readIds, signer.session?.pubkey],
  );

  const value = useMemo<ChatContextValue>(
    () => ({
      messages,
      receipts,
      unreadCount,
      readIds,
      sending,
      dockOpen,
      preferredPeer,
      openChat(peerPubkey) {
        setPreferredPeer(peerPubkey);
        setDockOpen(true);
      },
      closeChat() {
        setDockOpen(false);
      },
      send,
      markConversationRead,
      async requestNotifications() {
        if (typeof Notification === "undefined") return "unsupported";
        return Notification.requestPermission();
      },
    }),
    [
      markConversationRead,
      messages,
      dockOpen,
      preferredPeer,
      readIds,
      receipts,
      send,
      sending,
      unreadCount,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const value = useContext(ChatContext);
  if (!value) throw new Error("useChat must be used inside ChatProvider");
  return value;
}
