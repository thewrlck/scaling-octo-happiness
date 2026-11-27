"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LockKeyhole, MessageCircle, Plus, Send } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSigner } from "@/nostr/signer-context";
import {
  fetchInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import type {
  CampaignMessagePayload,
  CampaignPayload,
  CampaignUpdatePayload,
} from "@/schemas/campaign";
import { sponsorInboxPayloadSchema } from "@/schemas/campaign";
import { siteConfig } from "@/config/site";
import { protocolSchemas, protocolSubjects } from "@/config/protocol";
import { createCampaignGiftWrap } from "@/nostr/campaign-events";
import { publishPrivateEvent } from "@/nostr/publish";
import { unixNow } from "@/lib/time";
import { readCampaignCache } from "@/lib/campaign-cache";

type SponsorInboxPayload = CampaignUpdatePayload | CampaignMessagePayload;

const statusLabels = {
  submitted: { it: "Inviata", en: "Submitted" },
  under_review: { it: "In revisione", en: "Under review" },
  negotiating: { it: "In negoziazione", en: "Negotiating" },
  approved: { it: "Approvata", en: "Approved" },
  rejected: { it: "Rifiutata", en: "Rejected" },
  completed: { it: "Conclusa", en: "Completed" },
} as const;

export function SponsorCampaigns({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [campaigns, setCampaigns] = useState<CampaignPayload[]>([]);
  const [inbox, setInbox] = useState<PrivateMessage<SponsorInboxPayload>[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!signer.session) return;
    const local = readCampaignCache();
    queueMicrotask(() => setCampaigns(local));

    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-sponsor") ?? "{}",
      ) as {
        inbox?: PrivateMessage<SponsorInboxPayload>[];
      };
      queueMicrotask(() => setInbox(fixture.inbox ?? []));
      return;
    }

    void fetchInboxMessages<SponsorInboxPayload>(
      signer.session.pubkey,
      signer.decrypt,
      (payload) => sponsorInboxPayloadSchema.parse(payload),
    )
      .then((messages) =>
        setInbox(
          messages.filter(
            (message) =>
              message.sender === siteConfig.agencyPubkey &&
               ((message.payload?.schema === protocolSchemas.campaignUpdate &&
                 message.subject === protocolSubjects.campaignUpdate) ||
                 (message.payload?.schema === protocolSchemas.campaignMessage &&
                   message.subject === protocolSubjects.campaignMessage)),
          ),
        ),
      )
      .catch(() => undefined);
  }, [signer.decrypt, signer.session]);

  const updates = useMemo(
    () =>
      inbox.filter(
        (
          message,
        ): message is PrivateMessage<CampaignUpdatePayload> =>
           message.payload.schema === protocolSchemas.campaignUpdate,
      ),
    [inbox],
  );

  if (!signer.session) {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>
          {locale === "it"
            ? "Collega Nostr per vedere le campagne"
            : "Connect Nostr to view campaigns"}
        </h2>
        <Link className="button button-primary" href={`/${locale}/connect/`}>
          {locale === "it" ? "Collega Nostr" : "Connect Nostr"}
        </Link>
      </div>
    );
  }

  async function sendMessage(campaignId: string) {
    const text = drafts[campaignId]?.trim();
    if (!text || !signer.session) return;
    setNotice("");
    try {
      const payload: CampaignMessagePayload = {
         schema: protocolSchemas.campaignMessage,
        version: 1,
        campaignId,
        text,
        sentAt: unixNow(),
      };
      const wrapped = await createCampaignGiftWrap(
        payload,
        {
          pubkey: signer.session.pubkey,
          encrypt: signer.encrypt,
          signEvent: signer.signEvent,
        },
        siteConfig.agencyPubkey,
         protocolSubjects.campaignMessage,
      );
      await publishPrivateEvent(wrapped, siteConfig.agencyPubkey);
      setSent((current) => ({
        ...current,
        [campaignId]: [...(current[campaignId] ?? []), text],
      }));
      setDrafts((current) => ({ ...current, [campaignId]: "" }));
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
    <div className="campaign-history">
      <div className="history-actions">
        <span>
          {campaigns.length}{" "}
          {locale === "it" ? "campagne locali" : "local campaigns"}
        </span>
        <Link
          className="button button-primary"
          href={`/${locale}/communities/`}
        >
          <Plus size={16} />
          {locale === "it" ? "Nuova campagna" : "New campaign"}
        </Link>
      </div>

      {notice && (
        <p className="form-notice form-notice-success" role="status">
          {notice}
        </p>
      )}

      {campaigns.length === 0 ? (
        <div className="empty-state">
          <h2>
            {locale === "it"
              ? "Nessuna campagna su questo dispositivo"
              : "No campaigns on this device"}
          </h2>
        </div>
      ) : (
        campaigns.map((campaign) => {
          const update = updates.find(
            (item) => item.payload.campaignId === campaign.id,
          );
          const status = update?.payload.status ?? campaign.status;
          const agencyMessages = inbox.filter(
            (item) =>
               item.payload.schema === protocolSchemas.campaignMessage &&
              item.payload.campaignId === campaign.id,
          ) as PrivateMessage<CampaignMessagePayload>[];
          return (
            <article className="history-card" key={campaign.id}>
              <header>
                <div>
                  <span>{campaign.sponsor.company}</span>
                  <h2>{campaign.title}</h2>
                </div>
                <span className={`campaign-status status-${status}`}>
                  {statusLabels[status][locale]}
                </span>
              </header>
              <p>{campaign.objective}</p>
              <div className="history-meta">
                <strong>
                  {new Intl.NumberFormat(locale).format(campaign.budget.sats)}{" "}
                  sats
                </strong>
                <span>{campaign.communities.length} community</span>
              </div>
              {update?.payload.note && (
                <div className="agency-note">
                  <strong>Sats Agency</strong>
                  <p>{update.payload.note}</p>
                </div>
              )}
              <div className="message-thread">
                {agencyMessages.map((message) => (
                  <p className="message incoming" key={message.wrapId}>
                    {message.payload.text}
                  </p>
                ))}
                {(sent[campaign.id] ?? []).map((text, index) => (
                  <p className="message outgoing" key={`${text}-${index}`}>
                    {text}
                  </p>
                ))}
              </div>
              <div className="message-composer">
                <MessageCircle size={17} />
                <input
                  aria-label={`${locale === "it" ? "Messaggio campagna" : "Campaign message"} ${campaign.title}`}
                  placeholder={
                    locale === "it"
                      ? "Scrivi a Sats Agency"
                      : "Message Sats Agency"
                  }
                  value={drafts[campaign.id] ?? ""}
                  onChange={(event) =>
                    setDrafts((current) => ({
                      ...current,
                      [campaign.id]: event.target.value,
                    }))
                  }
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label={locale === "it" ? "Invia messaggio" : "Send message"}
                  onClick={() => sendMessage(campaign.id)}
                >
                  <Send size={16} />
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
