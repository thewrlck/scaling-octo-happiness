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
import {
  workflowInboxPayloadSchema,
  type WorkflowInboxPayload,
} from "@/schemas/campaign";
import { z } from "zod";
import { publishWorkflowEvent } from "@/nostr/workflow-events";

export type ChatMessage = PrivateMessage<ChatMessagePayload>;
type ChatReceipt = PrivateMessage<ChatReadPayload>;
export type WorkflowActivity = PrivateMessage<WorkflowInboxPayload>;
const timelinePayloadSchema = z.union([
  chatInboxPayloadSchema,
  workflowInboxPayloadSchema,
]);
type TimelinePayload = z.infer<typeof timelinePayloadSchema>;

type ChatContextValue = {
  messages: ChatMessage[];
  receipts: ChatReceipt[];
  activities: WorkflowActivity[];
  unreadCount: number;
  readIds: Set<string>;
  sending: boolean;
  dockOpen: boolean;
  preferredPeer?: string;
  openChat(peerPubkey?: string): void;
  closeChat(): void;
  send(peerPubkey: string, text: string): Promise<void>;
  sendWorkflow(
    peerPubkey: string,
    subject: string,
    payload: WorkflowInboxPayload,
  ): Promise<void>;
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

const workflowSubjects = new Map<string, string>([
  [protocolSchemas.campaign, protocolSubjects.campaign],
  [protocolSchemas.proposal, protocolSubjects.proposal],
  [protocolSchemas.proposalResponse, protocolSubjects.proposalResponse],
  [protocolSchemas.campaignUpdate, protocolSubjects.campaignUpdate],
  [protocolSchemas.campaignMessage, protocolSubjects.campaignMessage],
  [protocolSchemas.proposalMessage, protocolSubjects.proposalMessage],
]);

export function workflowActivityId(message: WorkflowActivity) {
  return message.payload.chat?.activityId ?? message.wrapId;
}

export function workflowActivityPeer(
  message: WorkflowActivity,
  viewerPubkey: string,
) {
  if (message.payload.chat) {
    return chatPeer(
      viewerPubkey,
      message.sender,
      message.payload.chat.recipientPubkey,
    );
  }

  const directPeer = chatPeer(
    viewerPubkey,
    message.sender,
    message.recipient,
  );
  if (directPeer && directPeer !== viewerPubkey) return directPeer;

  // Legacy sender copies were wrapped to the sender itself and had no chat
  // metadata. Recover the hub peer where the payload still identifies it.
  if (message.sender === viewerPubkey && message.recipient === viewerPubkey) {
    if (viewerPubkey !== siteConfig.agencyPubkey) {
      return siteConfig.agencyPubkey;
    }
    if ("community" in message.payload) {
      return message.payload.community.pubkey;
    }
    if ("communityPubkey" in message.payload) {
      return message.payload.communityPubkey;
    }
  }
  return null;
}

function isAllowedWorkflowActivity(
  message: WorkflowActivity,
  viewerPubkey: string,
) {
  const expectedSubject = workflowSubjects.get(message.payload.schema);
  const peer = workflowActivityPeer(message, viewerPubkey);
  if (
    !expectedSubject ||
    message.subject !== expectedSubject ||
    !peer ||
    !canChat(viewerPubkey, peer)
  ) {
    return false;
  }
  return (
    !message.payload.chat ||
    message.payload.chat.conversationId ===
      chatConversationId(
        viewerPubkey === siteConfig.agencyPubkey ? peer : viewerPubkey,
      )
  );
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const signer = useSigner();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [receipts, setReceipts] = useState<ChatReceipt[]>([]);
  const [activities, setActivities] = useState<WorkflowActivity[]>([]);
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

  const addTimelineMessage = useCallback(
    (
      message: PrivateMessage<TimelinePayload>,
      notify: boolean,
      viewerPubkey: string,
    ) => {
      if (
        message.payload.schema === protocolSchemas.chatMessage ||
        message.payload.schema === protocolSchemas.chatRead
      ) {
        addInboxMessage(
          message as PrivateMessage<ChatInboxPayload>,
          notify,
          viewerPubkey,
        );
        return;
      }
      const activity = message as WorkflowActivity;
      if (!isAllowedWorkflowActivity(activity, viewerPubkey)) return;
      const id = workflowActivityId(activity);
      setActivities((current) =>
        current.some((item) => workflowActivityId(item) === id)
          ? current
          : [...current, activity].sort(
              (a, b) =>
                (a.payload.chat?.createdAt ?? a.createdAt) -
                (b.payload.chat?.createdAt ?? b.createdAt),
            ),
      );
      if (
        notify &&
        activity.sender !== viewerPubkey &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        new Notification("Nuovo aggiornamento privato", {
          body:
            activity.sender === siteConfig.agencyPubkey
              ? "Mittente: Sats Agency"
              : `Mittente: ${activity.sender.slice(0, 10)}…`,
          tag: activity.payload.chat?.conversationId ?? id,
        });
      }
    },
    [addInboxMessage],
  );

  useEffect(() => {
    const viewerPubkey = signer.session?.pubkey;
    if (!viewerPubkey || signer.session?.type === "nip55") {
      queueMicrotask(() => {
        setMessages([]);
        setReceipts([]);
        setActivities([]);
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
        activities?: Array<PrivateMessage<WorkflowInboxPayload>>;
      };
      queueMicrotask(() => {
        for (const message of fixture.messages ?? []) {
          addInboxMessage(message, false, viewerPubkey);
        }
        for (const activity of fixture.activities ?? []) {
          addTimelineMessage(activity, false, viewerPubkey);
        }
      });
      return;
    }

    void fetchInboxMessages(
      viewerPubkey,
      signer.decrypt,
      (payload) => timelinePayloadSchema.parse(payload),
    )
      .then((items) => {
        if (disposed) return;
        for (const message of items) {
          addTimelineMessage(message, false, viewerPubkey);
        }
      })
      .catch(() => undefined);

    void subscribeInboxMessages(
      viewerPubkey,
      signer.decrypt,
      (payload) => timelinePayloadSchema.parse(payload),
      (message, live) => {
        if (!disposed) addTimelineMessage(message, live, viewerPubkey);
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
    addTimelineMessage,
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

  const sendWorkflow = useCallback(
    async (
      peerPubkey: string,
      subject: string,
      payload: WorkflowInboxPayload,
    ) => {
      if (!signer.session || signer.session.type === "nip55") {
        throw new Error("CHAT_SIGNER_REQUIRED");
      }
      setSending(true);
      try {
        const sent = await publishWorkflowEvent(
          payload,
          {
            pubkey: signer.session.pubkey,
            encrypt: signer.encrypt,
            signEvent: signer.signEvent,
          },
          peerPubkey,
          subject,
        );
        addTimelineMessage(
          {
            wrapId: sent.wrapId,
            sender: signer.session.pubkey,
            recipient: peerPubkey,
            subject,
            createdAt: sent.payload.chat.createdAt,
            payload: sent.payload,
          },
          false,
          signer.session.pubkey,
        );
      } finally {
        setSending(false);
      }
    },
    [
      addTimelineMessage,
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
      const unreadActivities = activities.filter((activity) => {
        const peer = workflowActivityPeer(activity, signer.session!.pubkey);
        return (
          activity.sender !== signer.session?.pubkey &&
          peer &&
          chatConversationId(
            signer.session?.pubkey === siteConfig.agencyPubkey
              ? peer
              : signer.session!.pubkey,
          ) === conversationId &&
          !readIds.has(workflowActivityId(activity))
        );
      });
      if (unread.length === 0 && unreadActivities.length === 0) return;

      const next = new Set(readIds);
      for (const message of unread) next.add(message.payload.id);
      for (const activity of unreadActivities) {
        next.add(workflowActivityId(activity));
      }
      setReadIds(next);
      window.localStorage.setItem(
        storageKey(signer.session.pubkey),
        JSON.stringify([...next]),
      );
      await Promise.allSettled(
        [
          ...unread.map((message) =>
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
          ...unreadActivities.flatMap((message) => {
            const messageId = message.payload.chat?.activityId;
            if (!messageId) return [];
            return [
          sendChatReadReceipt(
            {
              pubkey: signer.session!.pubkey,
              encrypt: signer.encrypt,
              signEvent: signer.signEvent,
            },
            message.sender,
            {
              conversationId,
              messageId,
            },
          ),
            ];
          }),
        ],
      );
    },
    [
      activities,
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
      ).length +
      activities.filter(
        (activity) =>
          activity.sender !== signer.session?.pubkey &&
          !readIds.has(workflowActivityId(activity)),
      ).length,
    [activities, messages, readIds, signer.session?.pubkey],
  );

  const value = useMemo<ChatContextValue>(
    () => ({
      messages,
      receipts,
      activities,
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
      sendWorkflow,
      markConversationRead,
      async requestNotifications() {
        if (typeof Notification === "undefined") return "unsupported";
        return Notification.requestPermission();
      },
    }),
    [
      markConversationRead,
      messages,
      activities,
      dockOpen,
      preferredPeer,
      readIds,
      receipts,
      send,
      sendWorkflow,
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
