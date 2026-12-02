"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCheck,
  LockKeyhole,
  MessageCircle,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { siteConfig } from "@/config/site";
import { protocolSchemas, protocolSubjects } from "@/config/protocol";
import type { Locale } from "@/i18n/config";
import { chatConversationId, chatPeer } from "@/nostr/chat";
import {
  fetchProfileCandidates,
  type ProfileCandidate,
} from "@/nostr/public-profiles";
import {
  fetchInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import { useSigner } from "@/nostr/signer-context";
import {
  campaignPayloadSchema,
  workflowInboxPayloadSchema,
  type CampaignStatus,
  type CampaignPayload,
} from "@/schemas/campaign";
import {
  useChat,
  workflowActivityId,
  workflowActivityPeer,
  type ChatMessage,
  type WorkflowActivity,
} from "./chat-context";

type Contact = {
  pubkey: string;
  name: string;
  type: "agency" | "community" | "sponsor";
};

function activityTimestamp(activity: WorkflowActivity) {
  return activity.payload.chat?.createdAt ?? activity.createdAt;
}

function activityPreview(activity: WorkflowActivity, locale: Locale) {
  const payload = activity.payload;
  if ("text" in payload) {
    return payload.text;
  }
  if ("communities" in payload) {
    return locale === "it" ? "Nuova richiesta" : "New request";
  }
  if ("community" in payload) {
    return locale === "it" ? "Nuova proposta" : "New proposal";
  }
  if ("proposalWrapId" in payload) {
    if (payload.status === "countered") {
      return locale === "it" ? "Nuova controproposta" : "New counteroffer";
    }
    return payload.status === "accepted"
      ? locale === "it"
        ? "Proposta accettata"
        : "Proposal accepted"
      : locale === "it"
        ? "Proposta rifiutata"
        : "Proposal declined";
  }
  return locale === "it" ? "Stato aggiornato" : "Status updated";
}

function WorkflowCard({
  activity,
  locale,
  actions,
}: {
  activity: WorkflowActivity;
  locale: Locale;
  actions?: ReactNode;
}) {
  const payload = activity.payload;
  if ("text" in payload) {
    return <p>{payload.text}</p>;
  }
  if ("communities" in payload) {
    return (
      <div className="workflow-card">
        <strong>{locale === "it" ? "Nuova richiesta" : "New request"}</strong>
        <h3>{payload.title}</h3>
        <p>{payload.objective}</p>
        <span>
          {new Intl.NumberFormat(locale).format(payload.budget.sats)} sats ·{" "}
          {payload.communities.length} community
        </span>
        {actions}
      </div>
    );
  }
  if ("community" in payload) {
    return (
      <div className="workflow-card">
        <strong>{locale === "it" ? "Nuova proposta" : "New proposal"}</strong>
        <h3>{payload.title}</h3>
        <p>{payload.objective}</p>
        <span>
          {new Intl.NumberFormat(locale).format(payload.budget.sats)} sats
        </span>
        {actions}
      </div>
    );
  }
  if ("proposalWrapId" in payload) {
    const accepted = payload.status === "accepted";
    const countered = payload.status === "countered";
    const total = payload.channelPrices?.reduce(
      (sum, price) => sum + price.sats,
      0,
    );
    return (
      <div className={`workflow-card workflow-${payload.status}`}>
        <strong>
          {countered
            ? locale === "it"
              ? "Nuova controproposta"
              : "New counteroffer"
            : accepted
            ? locale === "it"
              ? "Proposta accettata"
              : "Proposal accepted"
            : locale === "it"
              ? "Proposta rifiutata"
               : "Proposal declined"}
        </strong>
        {countered && payload.channelPrices && (
          <div className="workflow-prices">
            {payload.channelPrices.map((price) => (
              <span key={price.channel}>
                <b>{price.channel}</b>
                {new Intl.NumberFormat(locale).format(price.sats)} sats
              </span>
            ))}
            <strong>
              {locale === "it" ? "Totale" : "Total"} ·{" "}
              {new Intl.NumberFormat(locale).format(total ?? 0)} sats
            </strong>
          </div>
        )}
        {actions}
      </div>
    );
  }
  return (
    <div className="workflow-card">
      <strong>{locale === "it" ? "Stato aggiornato" : "Status updated"}</strong>
      <h3>{payload.status.replaceAll("_", " ")}</h3>
      {payload.note && <p>{payload.note}</p>}
      {actions}
    </div>
  );
}

type TimelineEntry =
  | { type: "message"; timestamp: number; item: ChatMessage }
  | { type: "activity"; timestamp: number; item: WorkflowActivity };

export function Messenger({
  locale,
  compact = false,
  onClose,
}: {
  locale: Locale;
  compact?: boolean;
  onClose?: () => void;
}) {
  const signer = useSigner();
  const chat = useChat();
  const [candidates, setCandidates] = useState<ProfileCandidate[]>([]);
  const [sponsors, setSponsors] = useState<
    Array<{ pubkey: string; name: string }>
  >([]);
  const [selectedPeer, setSelectedPeer] = useState<string>();
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [contactQuery, setContactQuery] = useState("");
  const [workflowStatuses, setWorkflowStatuses] = useState<
    Record<string, CampaignStatus>
  >({});
  const [quoteEditor, setQuoteEditor] = useState<string>();
  const [channelPrices, setChannelPrices] = useState<
    Record<string, Record<string, string>>
  >({});
  const viewerPubkey = signer.session?.pubkey;
  const isAgency = viewerPubkey === siteConfig.agencyPubkey;

  useEffect(() => {
    if (!chat.preferredPeer) return;
    queueMicrotask(() => setSelectedPeer(chat.preferredPeer));
  }, [chat.preferredPeer]);

  useEffect(() => {
    if (!isAgency) return;
    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-agency") ?? "{}",
      ) as {
        candidates?: ProfileCandidate[];
        campaigns?: PrivateMessage<CampaignPayload>[];
      };
      queueMicrotask(() => {
        setCandidates(fixture.candidates ?? []);
        setSponsors(
          (fixture.campaigns ?? []).map((campaign) => ({
            pubkey: campaign.sender,
            name: campaign.payload.sponsor.company,
          })),
        );
      });
      return;
    }
    void fetchProfileCandidates().then(setCandidates).catch(() => undefined);
    if (viewerPubkey) {
      void fetchInboxMessages(
        viewerPubkey,
        signer.decrypt,
        (payload) => campaignPayloadSchema.parse(payload),
      )
        .then((items) =>
          setSponsors(
            items
              .filter(
                (message) =>
                  message.subject === protocolSubjects.campaign &&
                  message.sender !== viewerPubkey,
              )
              .map((message) => ({
                pubkey: message.sender,
                name: message.payload.sponsor.company,
              })),
          ),
        )
        .catch(() => undefined);
    }
  }, [isAgency, signer.decrypt, viewerPubkey]);

  const contacts = useMemo<Contact[]>(() => {
    if (!viewerPubkey) return [];
    if (!isAgency) {
      return [
        {
          pubkey: siteConfig.agencyPubkey,
          name: "Sats Agency",
          type: "agency",
        },
      ];
    }
    const candidateNames = new Map(
      candidates.map((candidate) => [candidate.pubkey, candidate.name]),
    );
    const sponsorNames = new Map(
      sponsors.map((sponsor) => [sponsor.pubkey, sponsor.name]),
    );
    const peers = new Set(candidates.map((candidate) => candidate.pubkey));
    for (const sponsor of sponsors) peers.add(sponsor.pubkey);
    for (const message of chat.messages) {
      const peer = chatPeer(
        viewerPubkey,
        message.sender,
        message.payload.recipientPubkey,
      );
      if (peer) peers.add(peer);
    }
    for (const activity of chat.activities) {
      const peer = workflowActivityPeer(activity, viewerPubkey);
      if (peer) peers.add(peer);
    }
    return [...peers].map((pubkey) => ({
      pubkey,
      name:
        candidateNames.get(pubkey) ??
        sponsorNames.get(pubkey) ??
        `${pubkey.slice(0, 12)}…`,
      type: candidateNames.has(pubkey) ? "community" : "sponsor",
    }));
  }, [
    candidates,
    chat.activities,
    chat.messages,
    isAgency,
    sponsors,
    viewerPubkey,
  ]);

  useEffect(() => {
    if (compact || selectedPeer || contacts.length === 0) return;
    const unread = contacts.find((contact) =>
      chat.messages.some(
        (message) =>
          message.sender === contact.pubkey &&
          !chat.readIds.has(message.payload.id),
      ) ||
      chat.activities.some(
        (activity) =>
          workflowActivityPeer(activity, viewerPubkey!) === contact.pubkey &&
          activity.sender === contact.pubkey &&
          !chat.readIds.has(workflowActivityId(activity)),
      ),
    );
    queueMicrotask(() => setSelectedPeer((unread ?? contacts[0]).pubkey));
  }, [
    chat.activities,
    chat.messages,
    chat.readIds,
    compact,
    contacts,
    selectedPeer,
    viewerPubkey,
  ]);

  const conversationId = selectedPeer
    ? chatConversationId(isAgency ? selectedPeer : viewerPubkey ?? selectedPeer)
    : undefined;
  const messages = useMemo(
    () =>
      conversationId
        ? chat.messages.filter(
            (message) => message.payload.conversationId === conversationId,
          )
        : [],
    [chat.messages, conversationId],
  );
  const activities = useMemo(
    () =>
      selectedPeer && viewerPubkey
        ? chat.activities.filter(
            (activity) =>
              workflowActivityPeer(activity, viewerPubkey) === selectedPeer,
          )
        : [],
    [chat.activities, selectedPeer, viewerPubkey],
  );
  const timeline = useMemo<TimelineEntry[]>(
    () =>
      [
        ...messages.map((message) => ({
          type: "message" as const,
          timestamp: message.payload.sentAt,
          item: message,
        })),
        ...activities.map((activity) => ({
          type: "activity" as const,
          timestamp: activityTimestamp(activity),
          item: activity,
        })),
      ].sort((a, b) => a.timestamp - b.timestamp),
    [activities, messages],
  );

  useEffect(() => {
    if (!conversationId) return;
    void chat.markConversationRead(conversationId);
  }, [chat, conversationId]);

  if (!signer.session) {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>{locale === "it" ? "Accesso richiesto" : "Sign-in required"}</h2>
        <p>
          {locale === "it"
            ? "Collega un signer Nostr per leggere i messaggi cifrati."
            : "Connect a Nostr signer to read encrypted messages."}
        </p>
        <Link className="button button-primary" href={`/${locale}/connect/`}>
          {locale === "it" ? "Collega Nostr" : "Connect Nostr"}
        </Link>
      </div>
    );
  }

  if (signer.session.type === "nip55") {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>
          {locale === "it"
            ? "Signer con cifratura richiesto"
            : "Encryption-capable signer required"}
        </h2>
        <p>
          {locale === "it"
            ? "NIP-55 è limitato all’identità. Usa NIP-07 o NIP-46 per la chat."
            : "NIP-55 is identity-only. Use NIP-07 or NIP-46 for chat."}
        </p>
      </div>
    );
  }

  const selected = contacts.find((contact) => contact.pubkey === selectedPeer);
  const visibleContacts = contacts.filter((contact) =>
    contact.name.toLowerCase().includes(contactQuery.trim().toLowerCase()),
  );

  async function submit() {
    if (!selectedPeer || !draft.trim()) return;
    setNotice("");
    try {
      await chat.send(selectedPeer, draft);
      setDraft("");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Message failed");
    }
  }

  function workflowActions(activity: WorkflowActivity) {
    const payload = activity.payload;
    if (
      isAgency &&
      activity.sender !== viewerPubkey &&
      "communities" in payload
    ) {
      return (
        <div className="workflow-actions">
          <label>
            <span className="sr-only">
              {locale === "it" ? "Nuovo stato" : "New status"}
            </span>
            <select
              aria-label={locale === "it" ? "Nuovo stato" : "New status"}
              value={workflowStatuses[payload.id] ?? "under_review"}
              onChange={(event) =>
                setWorkflowStatuses((current) => ({
                  ...current,
                  [payload.id]: event.target.value as CampaignStatus,
                }))
              }
            >
              <option value="under_review">
                {locale === "it" ? "In revisione" : "Under review"}
              </option>
              <option value="negotiating">
                {locale === "it" ? "In negoziazione" : "Negotiating"}
              </option>
              <option value="approved">
                {locale === "it" ? "Approvata" : "Approved"}
              </option>
              <option value="rejected">
                {locale === "it" ? "Rifiutata" : "Rejected"}
              </option>
              <option value="completed">
                {locale === "it" ? "Completata" : "Completed"}
              </option>
            </select>
          </label>
          <button
            type="button"
            className="button button-secondary button-small"
            disabled={chat.sending}
            onClick={() =>
              void chat
                .sendWorkflow(
                  activity.sender,
                  protocolSubjects.campaignUpdate,
                  workflowInboxPayloadSchema.parse({
                    schema: protocolSchemas.campaignUpdate,
                    version: 1,
                    campaignId: payload.id,
                    status:
                      workflowStatuses[payload.id] ?? "under_review",
                  }),
                )
                .catch((cause) =>
                  setNotice(
                    cause instanceof Error ? cause.message : "Update failed",
                  ),
                )
            }
          >
            {locale === "it" ? "Aggiorna stato" : "Update status"}
          </button>
          {payload.communities.map((community) => (
            <button
              type="button"
              className="button button-primary button-small"
              disabled={chat.sending}
              key={community.pubkey}
              onClick={() =>
                void chat
                  .sendWorkflow(
                    community.pubkey,
                    protocolSubjects.proposal,
                    workflowInboxPayloadSchema.parse({
                      schema: protocolSchemas.proposal,
                      version: 1,
                      campaignId: payload.id,
                      title: payload.title,
                      objective: payload.objective,
                      budget: payload.budget,
                      community: {
                        pubkey: community.pubkey,
                        name: community.name,
                        allocation: community.allocation,
                        channels: community.channels,
                      },
                      sponsor: { disclosed: false },
                      status: "contacted",
                    }),
                  )
                  .catch((cause) =>
                    setNotice(
                      cause instanceof Error
                        ? cause.message
                        : "Forward failed",
                    ),
                  )
              }
            >
              {locale === "it"
                ? `Inoltra a ${community.name}`
                : `Forward to ${community.name}`}
            </button>
          ))}
        </div>
      );
    }
    if (
      !isAgency &&
      activity.sender === siteConfig.agencyPubkey &&
      "community" in payload
    ) {
      const activityId = workflowActivityId(activity);
      const prices = channelPrices[activityId] ?? {};
      const quoteComplete =
        payload.community.channels.length > 0 &&
        payload.community.channels.every((channel) => {
          const value = Number(prices[channel]);
          return Number.isSafeInteger(value) && value > 0;
        });
      return (
        <div className="workflow-actions">
          {(["accepted", "declined"] as const).map((status) => (
            <button
              type="button"
              className={
                status === "accepted"
                  ? "button button-primary button-small"
                  : "button button-secondary button-small"
              }
              disabled={chat.sending}
              key={status}
              onClick={() =>
                void chat
                  .sendWorkflow(
                    siteConfig.agencyPubkey,
                    protocolSubjects.proposalResponse,
                    workflowInboxPayloadSchema.parse({
                      schema: protocolSchemas.proposalResponse,
                      version: 1,
                      campaignId: payload.campaignId,
                      proposalWrapId: activity.wrapId,
                      status,
                    }),
                  )
                  .catch((cause) =>
                    setNotice(
                      cause instanceof Error ? cause.message : "Response failed",
                    ),
                  )
              }
            >
              {status === "accepted"
                ? locale === "it"
                  ? "Accetta"
                  : "Accept"
                : locale === "it"
                  ? "Rifiuta"
                  : "Decline"}
            </button>
          ))}
          <button
            type="button"
            className="button button-secondary button-small"
            disabled={chat.sending}
            aria-expanded={quoteEditor === activityId}
            onClick={() =>
              setQuoteEditor((current) =>
                current === activityId ? undefined : activityId,
              )
            }
          >
            {locale === "it" ? "Proponi prezzi" : "Propose prices"}
          </button>
          {quoteEditor === activityId && (
            <div className="workflow-quote-editor">
              {payload.community.channels.map((channel) => (
                <label key={channel}>
                  <span>{channel}</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    aria-label={`${locale === "it" ? "Prezzo" : "Price"} ${channel} sats`}
                    value={prices[channel] ?? ""}
                    onChange={(event) =>
                      setChannelPrices((current) => ({
                        ...current,
                        [activityId]: {
                          ...(current[activityId] ?? {}),
                          [channel]: event.target.value,
                        },
                      }))
                    }
                    placeholder="sats"
                  />
                </label>
              ))}
              <button
                type="button"
                className="button button-primary button-small"
                disabled={chat.sending || !quoteComplete}
                onClick={() =>
                  void chat
                    .sendWorkflow(
                      siteConfig.agencyPubkey,
                      protocolSubjects.proposalResponse,
                      workflowInboxPayloadSchema.parse({
                        schema: protocolSchemas.proposalResponse,
                        version: 1,
                        campaignId: payload.campaignId,
                        proposalWrapId: activity.wrapId,
                        status: "countered",
                        channelPrices: payload.community.channels.map(
                          (channel) => ({
                            channel,
                            sats: Number(prices[channel]),
                          }),
                        ),
                      }),
                    )
                    .then(() => setQuoteEditor(undefined))
                    .catch((cause) =>
                      setNotice(
                        cause instanceof Error
                          ? cause.message
                          : "Counteroffer failed",
                      ),
                    )
                }
              >
                {locale === "it"
                  ? "Invia controproposta"
                  : "Send counteroffer"}
              </button>
            </div>
          )}
        </div>
      );
    }
    return undefined;
  }

  return (
    <section
      className={`messenger ${compact ? "messenger-compact" : ""} ${
        compact && selected ? "has-conversation" : ""
      }`}
    >
      <aside className="messenger-sidebar">
        <div className="messenger-sidebar-title">
          <MessageCircle size={20} />
          <div>
            <strong>{compact ? "Chat" : locale === "it" ? "Messaggi" : "Messages"}</strong>
            <small>
              {locale === "it"
                ? "Cifratura NIP-17/NIP-44"
                : "NIP-17/NIP-44 encrypted"}
            </small>
          </div>
          {onClose && (
            <button
              className="icon-button messenger-close"
              type="button"
              aria-label={locale === "it" ? "Chiudi messaggi" : "Close messages"}
              onClick={onClose}
            >
              <X size={17} />
            </button>
          )}
        </div>
        {compact && (
          <label className="messenger-search">
            <Search size={17} />
            <span className="sr-only">
              {locale === "it" ? "Cerca conversazioni" : "Search conversations"}
            </span>
            <input
              type="search"
              placeholder={locale === "it" ? "Cerca" : "Search"}
              value={contactQuery}
              onChange={(event) => setContactQuery(event.target.value)}
            />
          </label>
        )}
        <div className="messenger-contacts">
          {visibleContacts.map((contact) => {
            const unread = chat.messages.filter(
              (message) =>
                message.sender === contact.pubkey &&
                !chat.readIds.has(message.payload.id),
            ).length +
              chat.activities.filter(
                (activity) =>
                  viewerPubkey &&
                  workflowActivityPeer(activity, viewerPubkey) ===
                    contact.pubkey &&
                  activity.sender === contact.pubkey &&
                  !chat.readIds.has(workflowActivityId(activity)),
              ).length;
            const latestMessage = chat.messages
              .filter(
                (message) =>
                  message.payload.conversationId ===
                  chatConversationId(
                    isAgency ? contact.pubkey : viewerPubkey ?? contact.pubkey,
                  ),
              )
              .at(-1);
            const latestActivity = chat.activities
              .filter(
                (activity) =>
                  viewerPubkey &&
                  workflowActivityPeer(activity, viewerPubkey) ===
                    contact.pubkey,
              )
              .at(-1);
            const latest =
              latestActivity &&
              (!latestMessage ||
                activityTimestamp(latestActivity) >
                  latestMessage.payload.sentAt)
                ? {
                    sender: latestActivity.sender,
                    text: activityPreview(latestActivity, locale),
                  }
                : latestMessage
                  ? {
                      sender: latestMessage.sender,
                      text: latestMessage.payload.text,
                    }
                  : undefined;
            return (
              <button
                className={selectedPeer === contact.pubkey ? "active" : ""}
                type="button"
                key={contact.pubkey}
                onClick={() => setSelectedPeer(contact.pubkey)}
              >
                <span className="community-avatar">
                  {contact.name.slice(0, 2).toUpperCase()}
                </span>
                <span>
                  <strong>{contact.name}</strong>
                  <small>
                    {latest
                      ? `${latest.sender === viewerPubkey ? locale === "it" ? "Tu: " : "You: " : ""}${latest.text}`
                      : contact.type === "community"
                        ? "Community"
                        : contact.type === "sponsor"
                          ? "Sponsor"
                          : "Sats Agency"}
                  </small>
                </span>
                {unread > 0 && <b>{unread}</b>}
              </button>
            );
          })}
        </div>
      </aside>

      <div className="messenger-conversation">
        {selected ? (
          <>
            <header>
              {compact && (
                <button
                  className="icon-button messenger-back"
                  type="button"
                  aria-label={
                    locale === "it"
                      ? "Torna alle conversazioni"
                      : "Back to conversations"
                  }
                  onClick={() => setSelectedPeer(undefined)}
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              <div className="community-avatar">
                {selected.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {locale === "it"
                    ? "Conversazione privata con Sats Agency"
                    : "Private conversation with Sats Agency"}
                </p>
              </div>
              {compact && onClose && (
                <button
                  className="icon-button messenger-thread-close"
                  type="button"
                  aria-label={
                    locale === "it" ? "Chiudi messaggi" : "Close messages"
                  }
                  onClick={onClose}
                >
                  <X size={17} />
                </button>
              )}
            </header>
            <div className="messenger-thread" aria-live="polite">
              {timeline.length === 0 && (
                <div className="messenger-empty">
                  <MessageCircle />
                  <p>
                    {locale === "it"
                      ? "Inizia una conversazione cifrata."
                      : "Start an encrypted conversation."}
                  </p>
                </div>
              )}
              {timeline.map((entry) => {
                const outgoing = entry.item.sender === viewerPubkey;
                const id =
                  entry.type === "message"
                    ? entry.item.payload.id
                    : workflowActivityId(entry.item);
                const read = chat.receipts.some(
                  (receipt) =>
                    receipt.payload.messageId === id &&
                    receipt.sender === selectedPeer,
                );
                return (
                  <div
                    className={`messenger-message ${
                      entry.type === "activity" ? "workflow-message" : ""
                    } ${outgoing ? "outgoing" : "incoming"}`}
                    key={`${entry.type}-${id}`}
                  >
                    {entry.type === "message" ? (
                      <p>{entry.item.payload.text}</p>
                    ) : (
                      <WorkflowCard
                        activity={entry.item}
                        locale={locale}
                        actions={workflowActions(entry.item)}
                      />
                    )}
                    <small>
                      {new Intl.DateTimeFormat(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(entry.timestamp * 1000))}
                      {outgoing && (
                        <>
                          {" · "}
                          <CheckCheck size={14} />
                          {read
                            ? locale === "it"
                              ? "Letto"
                              : "Read"
                            : locale === "it"
                              ? "Inviato"
                              : "Sent"}
                        </>
                      )}
                    </small>
                  </div>
                );
              })}
            </div>
            {notice && (
              <p className="form-notice form-notice-error" role="alert">
                {notice}
              </p>
            )}
            <div className="messenger-composer">
              <textarea
                aria-label={locale === "it" ? "Nuovo messaggio" : "New message"}
                placeholder={
                  locale === "it" ? "Scrivi un messaggio…" : "Write a message…"
                }
                value={draft}
                maxLength={4000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submit();
                  }
                }}
              />
              <button
                className="icon-button"
                type="button"
                disabled={!draft.trim() || chat.sending}
                aria-label={locale === "it" ? "Invia messaggio" : "Send message"}
                onClick={() => void submit()}
              >
                <Send size={18} />
              </button>
            </div>
          </>
        ) : (
          <div className="messenger-empty">
            <MessageCircle />
            <p>
              {locale === "it"
                ? "Nessun contatto disponibile."
                : "No contacts available."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
