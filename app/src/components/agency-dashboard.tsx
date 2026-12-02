"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Inbox,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import { siteConfig } from "@/config/site";
import { protocolSchemas, protocolSubjects } from "@/config/protocol";
import { useSigner } from "@/nostr/signer-context";
import {
  fetchCommunityVerificationStates,
  fetchProfileCandidates,
  type ProfileCandidate,
} from "@/nostr/public-profiles";
import {
  fetchInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import type {
  CampaignPayload,
  ProposalResponsePayload,
  WorkflowInboxPayload,
} from "@/schemas/campaign";
import { workflowInboxPayloadSchema } from "@/schemas/campaign";
import { useChat } from "./chat-context";

export function AgencyDashboard({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const chat = useChat();
  const [tab, setTab] = useState<"reviews" | "campaigns">("reviews");
  const [candidates, setCandidates] = useState<ProfileCandidate[]>([]);
  const [campaigns, setCampaigns] = useState<
    PrivateMessage<CampaignPayload>[]
  >([]);
  const [responses, setResponses] = useState<
    PrivateMessage<ProposalResponsePayload>[]
  >([]);
  const [verificationStates, setVerificationStates] = useState<
    Record<string, "verified" | "suspended">
  >({});

  const authorized =
    signer.session?.pubkey === siteConfig.agencyPubkey &&
    signer.session.type !== "nip55";

  useEffect(() => {
    if (!authorized) return;
    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-agency") ?? "{}",
      ) as {
        candidates?: ProfileCandidate[];
        campaigns?: PrivateMessage<CampaignPayload>[];
        responses?: PrivateMessage<ProposalResponsePayload>[];
        verificationStates?: Record<string, "verified" | "suspended">;
      };
      queueMicrotask(() => {
        setCandidates(fixture.candidates ?? []);
        setCampaigns(fixture.campaigns ?? []);
        setResponses(fixture.responses ?? []);
        setVerificationStates(fixture.verificationStates ?? {});
      });
      return;
    }

    void fetchProfileCandidates().then(setCandidates).catch(() => undefined);
    void fetchCommunityVerificationStates()
      .then(setVerificationStates)
      .catch(() => undefined);
    if (!signer.session) return;
    void fetchInboxMessages<WorkflowInboxPayload>(
      signer.session.pubkey,
      signer.decrypt,
      (payload) => workflowInboxPayloadSchema.parse(payload),
    )
      .then((items) => {
        setCampaigns(
          items.filter(
            (message): message is PrivateMessage<CampaignPayload> =>
              message.subject === protocolSubjects.campaign &&
              message.payload.schema === protocolSchemas.campaign,
          ),
        );
        setResponses(
          items.filter(
            (message): message is PrivateMessage<ProposalResponsePayload> =>
              message.subject === protocolSubjects.proposalResponse &&
              message.payload.schema === protocolSchemas.proposalResponse,
          ),
        );
      })
      .catch(() => undefined);
  }, [authorized, signer.decrypt, signer.session]);

  if (!signer.session) {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>{locale === "it" ? "Accesso richiesto" : "Sign-in required"}</h2>
        <Link className="button button-primary" href={`/${locale}/connect/`}>
          {locale === "it" ? "Collega Nostr" : "Connect Nostr"}
        </Link>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>
          {locale === "it" ? "Identità non autorizzata" : "Unauthorized identity"}
        </h2>
        <p>
          {locale === "it"
            ? "Questa area riconosce esclusivamente la firma dell’npub ufficiale di Sats Agency."
            : "This area only recognizes the official Sats Agency npub."}
        </p>
      </div>
    );
  }

  return (
    <div className="agency-workspace">
      <div className="agency-authorized">
        <ShieldCheck size={20} />
        <span>
          {locale === "it"
            ? "Identità ufficiale verificata"
            : "Official identity verified"}
        </span>
      </div>

      <div className="form-notice" role="status">
        <strong>
          {locale === "it"
            ? "La chat è il centro operativo"
            : "Chat is the operational workspace"}
        </strong>
        <p>
          {locale === "it"
            ? "Apri una conversazione per inoltrare proposte, cambiare stato e negoziare. Questa pagina mostra solo il riepilogo."
            : "Open a conversation to forward proposals, change status and negotiate. This page is summary-only."}
        </p>
      </div>

      <div className="agency-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === "reviews"}
          onClick={() => setTab("reviews")}
          type="button"
        >
          <Users size={17} />
          {locale === "it" ? "Community da verificare" : "Community reviews"}
          <span>{candidates.length}</span>
        </button>
        <button
          role="tab"
          aria-selected={tab === "campaigns"}
          onClick={() => setTab("campaigns")}
          type="button"
        >
          <Inbox size={17} />
          {locale === "it" ? "Campagne ricevute" : "Campaign inbox"}
          <span>{campaigns.length}</span>
        </button>
      </div>

      {tab === "reviews" ? (
        <section className="agency-list" role="tabpanel">
          {candidates.map((candidate) => {
            const verificationState =
              verificationStates[candidate.eventId];
            return (
              <article key={candidate.eventId} className="review-card">
                <div className="community-avatar">
                  {candidate.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2>{candidate.name}</h2>
                  <p>{candidate.summary}</p>
                  <small>
                    {candidate.channels.length} channels ·{" "}
                    {candidate.pubkey.slice(0, 10)}… ·{" "}
                    {verificationState === "verified"
                      ? locale === "it"
                        ? "verificata"
                        : "verified"
                      : verificationState === "suspended"
                        ? locale === "it"
                          ? "sospesa"
                          : "suspended"
                        : locale === "it"
                          ? "in attesa"
                          : "pending"}
                  </small>
                </div>
                <div className="review-actions">
                  <Link
                    className="button button-secondary"
                    href={`/${locale}/dashboard/agency/community/?event=${candidate.eventId}`}
                  >
                    {locale === "it" ? "Esamina dati" : "Review details"}
                  </Link>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => chat.openChat(candidate.pubkey)}
                  >
                    <MessageCircle size={15} />
                    {locale === "it" ? "Apri chat" : "Open chat"}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="agency-list" role="tabpanel">
          {campaigns.map((campaign) => (
            <article key={campaign.wrapId} className="campaign-inbox-card">
              <div className="campaign-inbox-header">
                <div>
                  <span>{campaign.payload.sponsor.company}</span>
                  <h2>{campaign.payload.title}</h2>
                </div>
                <strong>
                  {new Intl.NumberFormat(locale).format(
                    campaign.payload.budget.sats,
                  )}{" "}
                  sats
                </strong>
              </div>
              <p>{campaign.payload.objective}</p>
              <div className="proposal-list">
                {campaign.payload.communities.map((community) => {
                  const response = responses.find(
                    (item) =>
                      item.payload.campaignId === campaign.payload.id &&
                      item.sender === community.pubkey,
                  );
                  return (
                    <div className="proposal-row" key={community.pubkey}>
                      <span>
                        <strong>{community.name}</strong>
                        {response
                          ? ` · ${
                              response.payload.status === "accepted"
                                ? locale === "it"
                                  ? "accettata"
                                  : "accepted"
                                : response.payload.status === "countered"
                                  ? locale === "it"
                                    ? "controproposta"
                                    : "counteroffer"
                                  : locale === "it"
                                    ? "rifiutata"
                                    : "declined"
                            }`
                          : ` · ${locale === "it" ? "in attesa" : "pending"}`}
                      </span>
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        onClick={() => chat.openChat(community.pubkey)}
                      >
                        <MessageCircle size={14} />
                        {locale === "it"
                          ? "Apri chat community"
                          : "Open community chat"}
                      </button>
                    </div>
                  );
                })}
              </div>
              <button
                className="button button-primary"
                type="button"
                onClick={() => chat.openChat(campaign.sender)}
              >
                <MessageCircle size={15} />
                {locale === "it"
                  ? "Gestisci nella chat sponsor"
                  : "Manage in sponsor chat"}
              </button>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
