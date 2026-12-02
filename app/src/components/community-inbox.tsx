"use client";

import { useEffect, useState } from "react";
import { Check, Inbox, Send, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSigner } from "@/nostr/signer-context";
import {
  fetchInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import { siteConfig } from "@/config/site";
import { protocolSchemas, protocolSubjects } from "@/config/protocol";
import { publishWorkflowEvent } from "@/nostr/workflow-events";
import type {
  ProposalMessagePayload,
  ProposalPayload,
} from "@/schemas/campaign";
import { communityInboxPayloadSchema } from "@/schemas/campaign";
import { unixNow } from "@/lib/time";
import {
  readCommunityResponses,
  saveCommunityResponse,
} from "@/lib/workflow-cache";

type CommunityInboxPayload = ProposalPayload | ProposalMessagePayload;

export function CommunityInbox({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [proposals, setProposals] = useState<
    PrivateMessage<ProposalPayload>[]
  >([]);
  const [messages, setMessages] = useState<
    PrivateMessage<ProposalMessagePayload>[]
  >([]);
  const [answered, setAnswered] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sentMessages, setSentMessages] = useState<Record<string, string[]>>(
    {},
  );
  const [quoteEditor, setQuoteEditor] = useState<string>();
  const [channelPrices, setChannelPrices] = useState<
    Record<string, Record<string, string>>
  >({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!signer.session) return;
    queueMicrotask(() => setAnswered(readCommunityResponses()));
    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-community") ?? "{}",
      ) as {
        proposals?: PrivateMessage<ProposalPayload>[];
        messages?: PrivateMessage<ProposalMessagePayload>[];
      };
      queueMicrotask(() => {
        setProposals(
          (fixture.proposals ?? []).filter(
            (item) =>
              item.payload.community.pubkey === signer.session?.pubkey,
          ),
        );
        setMessages(
          (fixture.messages ?? []).filter(
            (item) =>
              item.payload.communityPubkey === signer.session?.pubkey,
          ),
        );
      });
      return;
    }
    void fetchInboxMessages<CommunityInboxPayload>(
      signer.session.pubkey,
      signer.decrypt,
      (payload) => communityInboxPayloadSchema.parse(payload),
    )
      .then((items) => {
        setProposals(
          items.filter(
            (item): item is PrivateMessage<ProposalPayload> =>
              item.sender === siteConfig.agencyPubkey &&
               item.subject === protocolSubjects.proposal &&
               item.payload?.schema === protocolSchemas.proposal &&
              item.payload.community.pubkey === signer.session?.pubkey,
          ),
        );
        setMessages(
          items.filter(
            (item): item is PrivateMessage<ProposalMessagePayload> =>
              item.sender === siteConfig.agencyPubkey &&
               item.subject === protocolSubjects.proposalMessage &&
               item.payload?.schema === protocolSchemas.proposalMessage &&
              item.payload.communityPubkey === signer.session?.pubkey,
          ),
        );
      })
      .catch(() => undefined);
  }, [signer.decrypt, signer.session]);

  if (!signer.session || proposals.length === 0) return null;

  async function respond(
    message: PrivateMessage<ProposalPayload>,
    status: "accepted" | "declined" | "countered",
    prices?: Array<{ channel: string; sats: number }>,
  ) {
    if (!signer.session) return;
    setNotice("");
    try {
      await publishWorkflowEvent(
        {
           schema: protocolSchemas.proposalResponse,
          version: 1,
          campaignId: message.payload.campaignId,
          proposalWrapId: message.wrapId,
          status,
          channelPrices: prices,
        },
        {
          pubkey: signer.session.pubkey,
          encrypt: signer.encrypt,
          signEvent: signer.signEvent,
        },
        siteConfig.agencyPubkey,
        protocolSubjects.proposalResponse,
      );
      if (status !== "countered") {
        setAnswered(saveCommunityResponse(message.wrapId, status));
      } else {
        setQuoteEditor(undefined);
      }
      setNotice(
        locale === "it"
          ? status === "countered"
            ? "Controproposta cifrata inviata a Sats Agency."
            : `Risposta cifrata inviata: ${status === "accepted" ? "proposta accettata" : "proposta rifiutata"}.`
          : status === "countered"
            ? "Encrypted counteroffer sent to Sats Agency."
            : `Encrypted response sent: proposal ${status}.`,
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Response failed");
    }
  }

  async function sendMessage(message: PrivateMessage<ProposalPayload>) {
    if (!signer.session) return;
    const text = drafts[message.payload.campaignId]?.trim();
    if (!text) return;
    setNotice("");
    try {
      const payload: ProposalMessagePayload = {
       schema: protocolSchemas.proposalMessage,
        version: 1,
        campaignId: message.payload.campaignId,
        communityPubkey: signer.session.pubkey,
        text,
        sentAt: unixNow(),
      };
      await publishWorkflowEvent(
        payload,
        {
          pubkey: signer.session.pubkey,
          encrypt: signer.encrypt,
          signEvent: signer.signEvent,
        },
        siteConfig.agencyPubkey,
        protocolSubjects.proposalMessage,
      );
      setSentMessages((current) => ({
        ...current,
        [message.payload.campaignId]: [
          ...(current[message.payload.campaignId] ?? []),
          text,
        ],
      }));
      setDrafts((current) => ({
        ...current,
        [message.payload.campaignId]: "",
      }));
      setNotice(
        locale === "it"
          ? "Messaggio cifrato inviato a Sats Agency."
          : "Encrypted message sent to Sats Agency.",
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Message failed");
    }
  }

  return (
    <section className="community-inbox">
      <div className="community-inbox-title">
        <Inbox />
        <div>
          <p className="eyebrow">PRIVATE INBOX</p>
          <h2>
            {locale === "it"
              ? "Proposte da Sats Agency"
              : "Proposals from Sats Agency"}
          </h2>
        </div>
      </div>
      {notice && (
        <p className="form-notice form-notice-success" role="status">
          {notice}
        </p>
      )}
      <div className="community-proposals">
        {proposals.map((message) => {
          const response = answered[message.wrapId];
          const prices = channelPrices[message.wrapId] ?? {};
          const quoteComplete =
            message.payload.community.channels.length > 0 &&
            message.payload.community.channels.every((channel) => {
              const value = Number(prices[channel]);
              return Number.isSafeInteger(value) && value > 0;
            });
          return (
            <article key={message.wrapId}>
              <div>
                <span>
                  {message.payload.sponsor.disclosed
                    ? message.payload.sponsor.company
                    : locale === "it"
                      ? "Sponsor riservato"
                      : "Undisclosed sponsor"}
                </span>
                <h3>{message.payload.title}</h3>
                <p>{message.payload.objective}</p>
                <strong>
                  {new Intl.NumberFormat(locale).format(
                    message.payload.budget.sats,
                  )}{" "}
                  sats
                </strong>
              </div>
              {response ? (
                <span className={`proposal-response ${response}`}>
                  {response === "accepted"
                    ? locale === "it"
                      ? "Accettata"
                      : "Accepted"
                    : locale === "it"
                      ? "Rifiutata"
                      : "Declined"}
                </span>
              ) : (
                <div className="proposal-actions">
                   <button
                    className="button button-primary"
                    type="button"
                    onClick={() => respond(message, "accepted")}
                  >
                    <Check size={16} />
                    {locale === "it" ? "Accetta" : "Accept"}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => respond(message, "declined")}
                  >
                    <X size={16} />
                     {locale === "it" ? "Rifiuta" : "Decline"}
                   </button>
                   <button
                     className="button button-secondary"
                     type="button"
                     aria-expanded={quoteEditor === message.wrapId}
                     onClick={() =>
                       setQuoteEditor((current) =>
                         current === message.wrapId
                           ? undefined
                           : message.wrapId,
                       )
                     }
                   >
                     {locale === "it"
                       ? "Proponi prezzi"
                       : "Propose prices"}
                   </button>
                   {quoteEditor === message.wrapId && (
                     <div className="workflow-quote-editor">
                       {message.payload.community.channels.map((channel) => (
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
                                 [message.wrapId]: {
                                   ...(current[message.wrapId] ?? {}),
                                   [channel]: event.target.value,
                                 },
                               }))
                             }
                             placeholder="sats"
                           />
                         </label>
                       ))}
                       <button
                         className="button button-primary"
                         type="button"
                         disabled={!quoteComplete}
                         onClick={() =>
                           respond(
                             message,
                             "countered",
                             message.payload.community.channels.map(
                               (channel) => ({
                                 channel,
                                 sats: Number(prices[channel]),
                               }),
                             ),
                           )
                         }
                       >
                         <Send size={16} />
                         {locale === "it"
                           ? "Invia controproposta"
                           : "Send counteroffer"}
                       </button>
                     </div>
                   )}
                 </div>
              )}
              <div className="proposal-negotiation">
                <strong>
                  {locale === "it"
                    ? "Negoziazione privata"
                    : "Private negotiation"}
                </strong>
                <div className="message-thread">
                  {messages
                    .filter(
                      (item) =>
                        item.payload.campaignId === message.payload.campaignId,
                    )
                    .map((item) => (
                      <p className="message incoming" key={item.wrapId}>
                        {item.payload.text}
                      </p>
                    ))}
                  {(sentMessages[message.payload.campaignId] ?? []).map(
                    (text, index) => (
                      <p
                        className="message outgoing"
                        key={`${text}-${index}`}
                      >
                        {text}
                      </p>
                    ),
                  )}
                </div>
                <div className="message-composer">
                  <input
                    aria-label={`${locale === "it" ? "Messaggio proposta" : "Proposal message"} ${message.payload.title}`}
                    value={drafts[message.payload.campaignId] ?? ""}
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [message.payload.campaignId]: event.target.value,
                      }))
                    }
                    placeholder={
                      locale === "it"
                        ? "Scrivi a Sats Agency"
                        : "Message Sats Agency"
                    }
                  />
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={
                      locale === "it"
                        ? "Invia messaggio proposta"
                        : "Send proposal message"
                    }
                    onClick={() => sendMessage(message)}
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
