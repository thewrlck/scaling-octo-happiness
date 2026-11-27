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
import { useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/config/site";
import { protocolSubjects } from "@/config/protocol";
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
  type CampaignPayload,
} from "@/schemas/campaign";
import { useChat } from "./chat-context";

type Contact = {
  pubkey: string;
  name: string;
  type: "agency" | "community" | "sponsor";
};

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
    return [...peers].map((pubkey) => ({
      pubkey,
      name:
        candidateNames.get(pubkey) ??
        sponsorNames.get(pubkey) ??
        `${pubkey.slice(0, 12)}…`,
      type: candidateNames.has(pubkey) ? "community" : "sponsor",
    }));
  }, [candidates, chat.messages, isAgency, sponsors, viewerPubkey]);

  useEffect(() => {
    if (compact || selectedPeer || contacts.length === 0) return;
    const unread = contacts.find((contact) =>
      chat.messages.some(
        (message) =>
          message.sender === contact.pubkey &&
          !chat.readIds.has(message.payload.id),
      ),
    );
    queueMicrotask(() => setSelectedPeer((unread ?? contacts[0]).pubkey));
  }, [chat.messages, chat.readIds, compact, contacts, selectedPeer]);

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
            ).length;
            const latest = chat.messages
              .filter(
                (message) =>
                  message.payload.conversationId ===
                  chatConversationId(
                    isAgency ? contact.pubkey : viewerPubkey ?? contact.pubkey,
                  ),
              )
              .at(-1);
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
                      ? `${latest.sender === viewerPubkey ? locale === "it" ? "Tu: " : "You: " : ""}${latest.payload.text}`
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
              {messages.length === 0 && (
                <div className="messenger-empty">
                  <MessageCircle />
                  <p>
                    {locale === "it"
                      ? "Inizia una conversazione cifrata."
                      : "Start an encrypted conversation."}
                  </p>
                </div>
              )}
              {messages.map((message) => {
                const outgoing = message.sender === viewerPubkey;
                const read = chat.receipts.some(
                  (receipt) =>
                    receipt.payload.messageId === message.payload.id &&
                    receipt.sender === selectedPeer,
                );
                return (
                  <div
                    className={`messenger-message ${outgoing ? "outgoing" : "incoming"}`}
                    key={message.payload.id}
                  >
                    <p>{message.payload.text}</p>
                    <small>
                      {new Intl.DateTimeFormat(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(message.payload.sentAt * 1000))}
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
