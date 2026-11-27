"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Forward,
  Inbox,
  LockKeyhole,
  MessageCircle,
  Send,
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
  publishPrivateEvent,
} from "@/nostr/publish";
import {
  fetchInboxMessages,
  type PrivateMessage,
} from "@/nostr/private-messages";
import { createCampaignGiftWrap } from "@/nostr/campaign-events";
import type {
  CampaignMessagePayload,
  CampaignPayload,
  CampaignStatus,
  CampaignUpdatePayload,
  ProposalMessagePayload,
  ProposalResponsePayload,
} from "@/schemas/campaign";
import { agencyInboxPayloadSchema } from "@/schemas/campaign";
import { unixNow } from "@/lib/time";
import {
  readForwardedProposals,
  saveForwardedProposal,
} from "@/lib/workflow-cache";

type AgencyInboxPayload =
  | CampaignPayload
  | CampaignMessagePayload
  | ProposalMessagePayload
  | ProposalResponsePayload;

export function AgencyDashboard({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [tab, setTab] = useState<"reviews" | "campaigns">("reviews");
  const [candidates, setCandidates] = useState<ProfileCandidate[]>([]);
  const [campaigns, setCampaigns] = useState<
    PrivateMessage<CampaignPayload>[]
  >([]);
  const [messages, setMessages] = useState<
    PrivateMessage<CampaignMessagePayload>[]
  >([]);
  const [responses, setResponses] = useState<
    PrivateMessage<ProposalResponsePayload>[]
  >([]);
  const [proposalMessages, setProposalMessages] = useState<
    PrivateMessage<ProposalMessagePayload>[]
  >([]);
  const [verificationStates, setVerificationStates] = useState<
    Record<string, "verified" | "suspended">
  >({});
  const [forwarded, setForwarded] = useState<string[]>([]);
  const [statusDrafts, setStatusDrafts] = useState<
    Record<string, CampaignStatus>
  >({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>(
    {},
  );
  const [sentMessages, setSentMessages] = useState<Record<string, string[]>>(
    {},
  );
  const [communityDrafts, setCommunityDrafts] = useState<
    Record<string, string>
  >({});
  const [sentCommunityMessages, setSentCommunityMessages] = useState<
    Record<string, string[]>
  >({});
  const [notice, setNotice] = useState("");

  const authorized =
    signer.session?.pubkey === siteConfig.agencyPubkey &&
    signer.session.type !== "nip55";

  useEffect(() => {
    if (!authorized) return;
    queueMicrotask(() => setForwarded(readForwardedProposals()));
    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-agency") ?? "{}",
      ) as {
        candidates?: ProfileCandidate[];
        campaigns?: PrivateMessage<CampaignPayload>[];
        messages?: PrivateMessage<CampaignMessagePayload>[];
        responses?: PrivateMessage<ProposalResponsePayload>[];
        proposalMessages?: PrivateMessage<ProposalMessagePayload>[];
        verificationStates?: Record<string, "verified" | "suspended">;
      };
      queueMicrotask(() => {
        setCandidates(fixture.candidates ?? []);
        setCampaigns(fixture.campaigns ?? []);
        setMessages(fixture.messages ?? []);
        setResponses(fixture.responses ?? []);
        setProposalMessages(fixture.proposalMessages ?? []);
        setVerificationStates(fixture.verificationStates ?? {});
      });
      return;
    }

    void fetchProfileCandidates().then(setCandidates).catch(() => undefined);
    void fetchCommunityVerificationStates()
      .then(setVerificationStates)
      .catch(() => undefined);
    if (signer.session) {
      void fetchInboxMessages<AgencyInboxPayload>(
        signer.session.pubkey,
        signer.decrypt,
        (payload) => agencyInboxPayloadSchema.parse(payload),
      )
        .then((items) => {
          setCampaigns(
            items.filter(
              (
                message,
              ): message is PrivateMessage<CampaignPayload> =>
                message.subject === protocolSubjects.campaign &&
                message.payload?.schema === protocolSchemas.campaign,
            ),
          );
          setMessages(
            items.filter(
              (
                message,
              ): message is PrivateMessage<CampaignMessagePayload> =>
                message.subject === protocolSubjects.campaignMessage &&
                message.payload?.schema === protocolSchemas.campaignMessage,
            ),
          );
          setResponses(
            items.filter(
              (
                message,
              ): message is PrivateMessage<ProposalResponsePayload> =>
                message.subject === protocolSubjects.proposalResponse &&
                message.payload?.schema === protocolSchemas.proposalResponse,
            ),
          );
          setProposalMessages(
            items.filter(
              (
                message,
              ): message is PrivateMessage<ProposalMessagePayload> =>
                message.subject === protocolSubjects.proposalMessage &&
                message.payload?.schema === protocolSchemas.proposalMessage &&
                message.sender === message.payload.communityPubkey,
            ),
          );
        })
        .catch(() => undefined);
    }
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

  async function forwardToCommunity(
    campaign: PrivateMessage<CampaignPayload>,
    community: CampaignPayload["communities"][number],
  ) {
    setNotice("");
    try {
      const proposal = {
        schema: protocolSchemas.proposal,
        version: 1,
        campaignId: campaign.payload.id,
        title: campaign.payload.title,
        objective: campaign.payload.objective,
        budget: campaign.payload.budget,
        community,
        sponsor: { disclosed: false },
        status: "contacted",
      };
      const wrapped = await createCampaignGiftWrap(
        proposal,
        {
          pubkey: signer.session!.pubkey,
          encrypt: signer.encrypt,
          signEvent: signer.signEvent,
        },
        community.pubkey,
        protocolSubjects.proposal,
      );
      const result = await publishPrivateEvent(wrapped, community.pubkey);
      setForwarded(
        saveForwardedProposal(
          `${campaign.payload.id}:${community.pubkey}`,
        ),
      );
      setNotice(
        locale === "it"
          ? `Proposta cifrata inoltrata su ${result.accepted} relay.`
          : `Encrypted proposal forwarded through ${result.accepted} relays.`,
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Forward failed");
    }
  }

  async function sendToSponsor(
    campaign: PrivateMessage<CampaignPayload>,
    payload: CampaignUpdatePayload | CampaignMessagePayload,
    subject: string,
  ) {
    const wrapped = await createCampaignGiftWrap(
      payload,
      {
        pubkey: signer.session!.pubkey,
        encrypt: signer.encrypt,
        signEvent: signer.signEvent,
      },
      campaign.sender,
      subject,
    );
    return publishPrivateEvent(wrapped, campaign.sender);
  }

  async function updateCampaign(campaign: PrivateMessage<CampaignPayload>) {
    setNotice("");
    try {
      const status = statusDrafts[campaign.payload.id] ?? "under_review";
      const result = await sendToSponsor(
        campaign,
        {
          schema: protocolSchemas.campaignUpdate,
          version: 1,
          campaignId: campaign.payload.id,
          status,
          note: noteDrafts[campaign.payload.id]?.trim() || undefined,
        },
        protocolSubjects.campaignUpdate,
      );
      setNotice(
        locale === "it"
          ? `Aggiornamento cifrato inviato su ${result.accepted} relay.`
          : `Encrypted update sent through ${result.accepted} relays.`,
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Update failed");
    }
  }

  async function replyToSponsor(campaign: PrivateMessage<CampaignPayload>) {
    const text = messageDrafts[campaign.payload.id]?.trim();
    if (!text) return;
    setNotice("");
    try {
      await sendToSponsor(
        campaign,
        {
          schema: protocolSchemas.campaignMessage,
          version: 1,
          campaignId: campaign.payload.id,
          text,
          sentAt: unixNow(),
        },
        protocolSubjects.campaignMessage,
      );
      setSentMessages((current) => ({
        ...current,
        [campaign.payload.id]: [
          ...(current[campaign.payload.id] ?? []),
          text,
        ],
      }));
      setMessageDrafts((current) => ({
        ...current,
        [campaign.payload.id]: "",
      }));
      setNotice(
        locale === "it"
          ? "Messaggio cifrato inviato allo sponsor."
          : "Encrypted message sent to the sponsor.",
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Message failed");
    }
  }

  async function replyToCommunity(
    campaign: PrivateMessage<CampaignPayload>,
    community: CampaignPayload["communities"][number],
  ) {
    const key = `${campaign.payload.id}:${community.pubkey}`;
    const text = communityDrafts[key]?.trim();
    if (!text || !signer.session) return;
    setNotice("");
    try {
      const payload: ProposalMessagePayload = {
        schema: protocolSchemas.proposalMessage,
        version: 1,
        campaignId: campaign.payload.id,
        communityPubkey: community.pubkey,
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
        community.pubkey,
        protocolSubjects.proposalMessage,
      );
      await publishPrivateEvent(wrapped, community.pubkey);
      setSentCommunityMessages((current) => ({
        ...current,
        [key]: [...(current[key] ?? []), text],
      }));
      setCommunityDrafts((current) => ({ ...current, [key]: "" }));
      setNotice(
        locale === "it"
          ? `Messaggio cifrato inviato a ${community.name}.`
          : `Encrypted message sent to ${community.name}.`,
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Message failed");
    }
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

      {notice && (
        <p className="form-notice form-notice-success" role="status">
          {notice}
        </p>
      )}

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
              <div className="campaign-control-grid">
                <label className="field">
                  <span>{locale === "it" ? "Stato campagna" : "Campaign status"}</span>
                  <select
                    aria-label={`${locale === "it" ? "Stato campagna" : "Campaign status"} ${campaign.payload.title}`}
                    value={
                      statusDrafts[campaign.payload.id] ?? "under_review"
                    }
                    onChange={(event) =>
                      setStatusDrafts((current) => ({
                        ...current,
                        [campaign.payload.id]: event.target
                          .value as CampaignStatus,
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
                      {locale === "it" ? "Conclusa" : "Completed"}
                    </option>
                  </select>
                </label>
                <label className="field">
                  <span>{locale === "it" ? "Nota allo sponsor" : "Sponsor note"}</span>
                  <input
                    value={noteDrafts[campaign.payload.id] ?? ""}
                    onChange={(event) =>
                      setNoteDrafts((current) => ({
                        ...current,
                        [campaign.payload.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => updateCampaign(campaign)}
                >
                  <Send size={15} />
                  {locale === "it" ? "Invia aggiornamento" : "Send update"}
                </button>
              </div>
              <div className="proposal-list">
                {campaign.payload.communities.map((community) => {
                  const key = `${campaign.payload.id}:${community.pubkey}`;
                  const isForwarded = forwarded.includes(key);
                  const response = responses.find(
                    (item) =>
                      item.payload.campaignId === campaign.payload.id &&
                      item.sender === community.pubkey,
                  );
                  return (
                    <div className="proposal-row" key={community.pubkey}>
                      <div className="proposal-row-heading">
                        <span>
                          <strong>{community.name}</strong>
                          {community.allocation
                            ? ` · ${community.allocation}%`
                            : ""}
                          {response
                            ? ` · ${
                                response.payload.status === "accepted"
                                  ? locale === "it"
                                    ? "accettata"
                                    : "accepted"
                                  : locale === "it"
                                    ? "rifiutata"
                                    : "declined"
                              }`
                            : ""}
                        </span>
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={isForwarded}
                          onClick={() =>
                            forwardToCommunity(campaign, community)
                          }
                        >
                          <Forward size={14} />
                          {isForwarded
                            ? locale === "it"
                              ? "Inoltrata"
                              : "Forwarded"
                            : locale === "it"
                              ? "Inoltra proposta"
                              : "Forward proposal"}
                        </button>
                      </div>
                      <div className="proposal-negotiation compact">
                        {proposalMessages
                          .filter(
                            (item) =>
                              item.payload.campaignId === campaign.payload.id &&
                              item.payload.communityPubkey === community.pubkey,
                          )
                          .map((item) => (
                            <p className="message incoming" key={item.wrapId}>
                              {item.payload.text}
                            </p>
                          ))}
                        {(sentCommunityMessages[key] ?? []).map(
                          (text, index) => (
                            <p
                              className="message outgoing"
                              key={`${text}-${index}`}
                            >
                              {text}
                            </p>
                          ),
                        )}
                        <div className="message-composer">
                          <input
                            aria-label={`${locale === "it" ? "Messaggio community" : "Community message"} ${community.name}`}
                            value={communityDrafts[key] ?? ""}
                            onChange={(event) =>
                              setCommunityDrafts((current) => ({
                                ...current,
                                [key]: event.target.value,
                              }))
                            }
                            placeholder={
                              locale === "it"
                                ? `Scrivi a ${community.name}`
                                : `Message ${community.name}`
                            }
                          />
                          <button
                            className="icon-button"
                            type="button"
                            aria-label={`${locale === "it" ? "Invia messaggio a" : "Send message to"} ${community.name}`}
                            onClick={() =>
                              replyToCommunity(campaign, community)
                            }
                          >
                            <Send size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="agency-thread">
                <div className="community-inbox-title">
                  <MessageCircle size={18} />
                  <strong>
                    {locale === "it"
                      ? "Conversazione sponsor"
                      : "Sponsor conversation"}
                  </strong>
                </div>
                {messages
                  .filter(
                    (message) =>
                      message.payload.campaignId === campaign.payload.id &&
                      message.sender === campaign.sender,
                  )
                  .map((message) => (
                    <p className="message incoming" key={message.wrapId}>
                      {message.payload.text}
                    </p>
                  ))}
                {(sentMessages[campaign.payload.id] ?? []).map(
                  (text, index) => (
                    <p className="message outgoing" key={`${text}-${index}`}>
                      {text}
                    </p>
                  ),
                )}
                <div className="message-composer">
                  <input
                    aria-label={`${locale === "it" ? "Risposta sponsor" : "Sponsor reply"} ${campaign.payload.title}`}
                    value={messageDrafts[campaign.payload.id] ?? ""}
                    onChange={(event) =>
                      setMessageDrafts((current) => ({
                        ...current,
                        [campaign.payload.id]: event.target.value,
                      }))
                    }
                    placeholder={
                      locale === "it"
                        ? "Rispondi allo sponsor"
                        : "Reply to sponsor"
                    }
                  />
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={
                      locale === "it"
                        ? "Invia risposta sponsor"
                        : "Send sponsor reply"
                    }
                    onClick={() => replyToSponsor(campaign)}
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
