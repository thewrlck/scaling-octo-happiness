"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, LockKeyhole, Send, Trash2 } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSigner } from "@/nostr/signer-context";
import { createCampaignGiftWrap } from "@/nostr/campaign-events";
import { publishPrivateEvent } from "@/nostr/publish";
import { siteConfig } from "@/config/site";
import { protocolNamespace, protocolSchemas } from "@/config/protocol";
import {
  campaignPayloadSchema,
  type CampaignPayload,
} from "@/schemas/campaign";
import { appendCampaignCache } from "@/lib/campaign-cache";
import {
  parseCampaignSelection,
  serializeCampaignSelection,
} from "@/lib/campaign-selection";
import type { CommunityProfile } from "@/schemas/community";
import { parseCampaignDraft } from "@/lib/campaign-draft";

const campaignDraftKey = `${protocolNamespace}-campaign-draft`;

export function CampaignBuilder({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [communities, setCommunities] = useState<CommunityProfile[]>([]);
  const [channelSelections, setChannelSelections] = useState<
    Record<string, string[]>
  >({});
  const [allocationMode, setAllocationMode] =
    useState<CampaignPayload["allocationMode"]>("agency");
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [budget, setBudget] = useState(0);
  const [fiatAmount, setFiatAmount] = useState<number>();
  const [rateLoading, setRateLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<string>();
  const [draftReady, setDraftReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(
      "satsagency-campaign-selection",
    );
    if (!stored) return;
    try {
      const parsed = parseCampaignSelection(stored);
      if (parsed.length === 0) {
        window.localStorage.removeItem("satsagency-campaign-selection");
        return;
      }
      const equalShare = Math.floor(100 / parsed.length);
      const next = Object.fromEntries(
        parsed.map((profile, index) => [
          profile.pubkey,
          index === parsed.length - 1
            ? 100 - equalShare * (parsed.length - 1)
            : equalShare,
        ]),
      );
      const nextChannels = Object.fromEntries(
        parsed.map((profile) => [
          profile.pubkey,
          profile.channels.map((channel) => channel.id),
        ]),
      );
      const draft = parseCampaignDraft(
        window.localStorage.getItem(campaignDraftKey),
      );
      const restoredAllocations = Object.fromEntries(
        parsed.map((profile) => [
          profile.pubkey,
          draft?.allocations[profile.pubkey] ?? next[profile.pubkey],
        ]),
      );
      const restoredChannels = Object.fromEntries(
        parsed.map((profile) => {
          const available = new Set(
            profile.channels.map((channel) => channel.id),
          );
          const saved = draft?.channelSelections[profile.pubkey];
          return [
            profile.pubkey,
            saved
              ? saved.filter((channelId) => available.has(channelId))
              : nextChannels[profile.pubkey],
          ];
        }),
      );
      queueMicrotask(() => {
        setCommunities(parsed);
        setAllocations(restoredAllocations);
        setChannelSelections(restoredChannels);
        if (draft) {
          setCompany(draft.company);
          setContact(draft.contact);
          setTitle(draft.title);
          setObjective(draft.objective);
          setBudget(draft.budget);
          setFiatAmount(draft.fiatAmount);
          setAllocationMode(draft.allocationMode);
        }
        setDraftReady(true);
      });
    } catch {
      window.localStorage.removeItem("satsagency-campaign-selection");
      window.localStorage.removeItem(campaignDraftKey);
      queueMicrotask(() => setDraftReady(true));
    }
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    window.localStorage.setItem(
      campaignDraftKey,
      JSON.stringify({
        version: 1,
        company,
        contact,
        title,
        objective,
        budget,
        fiatAmount,
        allocationMode,
        allocations,
        channelSelections,
      }),
    );
  }, [
    allocationMode,
    allocations,
    budget,
    channelSelections,
    company,
    contact,
    draftReady,
    fiatAmount,
    objective,
    title,
  ]);

  const allocationTotal = Object.values(allocations).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );
  const allocationValid =
    allocationMode === "agency" || allocationTotal === 100;
  const channelsValid = communities.every(
    (community) => (channelSelections[community.pubkey]?.length ?? 0) > 0,
  );

  function toggleChannel(pubkey: string, channelId: string) {
    setChannelSelections((current) => {
      const selected = current[pubkey] ?? [];
      return {
        ...current,
        [pubkey]: selected.includes(channelId)
          ? selected.filter((id) => id !== channelId)
          : [...selected, channelId],
      };
    });
  }

  function removeCommunity(pubkey: string) {
    const nextCommunities = communities.filter(
      (community) => community.pubkey !== pubkey,
    );
    setCommunities(nextCommunities);
    if (nextCommunities.length > 0) {
      window.localStorage.setItem(
        "satsagency-campaign-selection",
        serializeCampaignSelection(nextCommunities),
      );
    } else {
      window.localStorage.removeItem("satsagency-campaign-selection");
    }
    setAllocations((current) => {
      const next = { ...current };
      delete next[pubkey];
      return next;
    });
    setChannelSelections((current) => {
      const next = { ...current };
      delete next[pubkey];
      return next;
    });
  }

  async function calculateFiat() {
    if (!budget) return;
    setRateLoading(true);
    setStatus(undefined);
    try {
      let btcEur: number;
      if (process.env.NEXT_PUBLIC_E2E === "1") {
        btcEur = 60_000;
      } else {
        const response = await fetch(
          "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur",
        );
        if (!response.ok) throw new Error("COINGECKO_UNAVAILABLE");
        const data = (await response.json()) as { bitcoin: { eur: number } };
        btcEur = data.bitcoin.eur;
      }
      setFiatAmount((budget / 100_000_000) * btcEur);
    } catch {
      setStatus(
        locale === "it"
          ? "CoinGecko non risponde. Puoi continuare: il budget in sats resta valido."
          : "CoinGecko is unavailable. You can continue: the sats budget remains valid.",
      );
    } finally {
      setRateLoading(false);
    }
  }

  async function submitCampaign(event: React.FormEvent) {
    event.preventDefault();
    if (
      !signer.session ||
      !allocationValid ||
      !channelsValid ||
      communities.length === 0
    ) {
      return;
    }
    setSending(true);
    setStatus(undefined);

    const now = Math.floor(Date.now() / 1000);
    const campaignId = crypto.randomUUID();
    const payload: CampaignPayload = campaignPayloadSchema.parse({
      schema: protocolSchemas.campaign,
      version: 1,
      id: campaignId,
      createdAt: now,
      sponsor: { company, contact },
      title,
      objective,
      budget: {
        sats: budget,
        fiatAmount,
        fiatCurrency: "EUR",
        rateProvider: fiatAmount ? "coingecko" : undefined,
        rateTimestamp: fiatAmount ? now : undefined,
      },
      allocationMode,
      communities: communities.map((community) => ({
        pubkey: community.pubkey,
        name: community.name,
        allocation:
          allocationMode === "custom"
            ? allocations[community.pubkey]
            : undefined,
        channels: channelSelections[community.pubkey],
        status: "pending",
      })),
      status: "submitted",
    });

    try {
      const wrapped = await createCampaignGiftWrap(payload, {
        pubkey: signer.session.pubkey,
        encrypt: signer.encrypt,
        signEvent: signer.signEvent,
      });
      const result = await publishPrivateEvent(
        wrapped,
        siteConfig.agencyPubkey,
      );
      appendCampaignCache(payload);
      window.localStorage.removeItem(campaignDraftKey);
      setStatus(
        locale === "it"
          ? `Campagna cifrata e inviata a Sats Agency su ${result.accepted} relay.`
          : `Campaign encrypted and sent to Sats Agency through ${result.accepted} relays.`,
      );
    } catch (cause) {
      setStatus(
        cause instanceof Error
          ? cause.message
          : locale === "it"
            ? "Invio non riuscito."
            : "Submission failed.",
      );
    } finally {
      setSending(false);
    }
  }

  if (!signer.session) {
    return (
      <div className="auth-gate">
        <LockKeyhole />
        <h2>
          {locale === "it"
            ? "Collega Nostr prima di creare la proposta"
            : "Connect Nostr before creating the proposal"}
        </h2>
        <p>
          {locale === "it"
            ? "La campagna sarà firmata e cifrata per Sats Agency."
            : "The campaign will be signed and encrypted for Sats Agency."}
        </p>
        <Link className="button button-primary" href={`/${locale}/connect/`}>
          {locale === "it" ? "Collega Nostr" : "Connect Nostr"}
        </Link>
      </div>
    );
  }

  if (communities.length === 0) {
    return (
      <div className="auth-gate">
        <h2>
          {locale === "it"
            ? "Seleziona almeno una community"
            : "Select at least one community"}
        </h2>
        <Link className="button button-primary" href={`/${locale}/communities/`}>
          {locale === "it" ? "Esplora la bacheca" : "Explore the board"}
        </Link>
      </div>
    );
  }

  return (
    <form className="editor-form" onSubmit={submitCampaign}>
      <section className="form-section">
        <div className="form-section-heading">
          <span>01</span>
          <div>
            <h2>{locale === "it" ? "Sponsor e brief" : "Sponsor and brief"}</h2>
            <p>
              {locale === "it"
                ? "Questi dati saranno cifrati e visibili solo a Sats Agency."
                : "This data will be encrypted and visible only to Sats Agency."}
            </p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>{locale === "it" ? "Azienda" : "Company"}</span>
            <input
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>{locale === "it" ? "Contatto" : "Contact"}</span>
            <input
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              required
            />
          </label>
          <label className="field field-wide">
            <span>{locale === "it" ? "Titolo campagna" : "Campaign title"}</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </label>
          <label className="field field-wide">
            <span>{locale === "it" ? "Obiettivo e deliverable" : "Objective and deliverables"}</span>
            <textarea
              value={objective}
              onChange={(event) => setObjective(event.target.value)}
              required
              minLength={20}
            />
          </label>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <span>02</span>
          <div>
            <h2>Budget</h2>
            <p>
              {locale === "it"
                ? "Il controvalore è informativo e viene fotografato al momento dell’invio."
                : "The fiat value is informational and recorded at submission time."}
            </p>
          </div>
        </div>
        <div className="budget-row">
          <label className="field">
            <span>Sats</span>
            <input
              type="number"
              min="1"
              value={budget || ""}
              onChange={(event) => setBudget(Number(event.target.value))}
              required
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            onClick={calculateFiat}
            disabled={!budget || rateLoading}
          >
            {rateLoading
              ? locale === "it"
                ? "Calcolo…"
                : "Calculating…"
              : locale === "it"
                ? "Calcola EUR"
                : "Calculate EUR"}
          </button>
          <output className="fiat-output">
            {fiatAmount === undefined
              ? "— EUR"
              : new Intl.NumberFormat(locale, {
                  style: "currency",
                  currency: "EUR",
                }).format(fiatAmount)}
          </output>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <span>03</span>
          <div>
            <h2>
              {locale === "it"
                ? "Community e allocazione"
                : "Communities and allocation"}
            </h2>
          </div>
        </div>
        <div className="allocation-toggle">
          <label>
            <input
              type="radio"
              checked={allocationMode === "agency"}
              onChange={() => setAllocationMode("agency")}
            />
            {locale === "it"
              ? "Sats Agency propone l’allocazione"
              : "Sats Agency proposes the allocation"}
          </label>
          <label>
            <input
              type="radio"
              checked={allocationMode === "custom"}
              onChange={() => setAllocationMode("custom")}
            />
            {locale === "it" ? "Definisco le percentuali" : "I set percentages"}
          </label>
        </div>
        <div className="campaign-community-list">
          {communities.map((community) => (
            <div key={community.pubkey} className="campaign-community">
              <div className="community-avatar">
                {community.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="campaign-community-info">
                <strong>{community.name}</strong>
                <fieldset className="channel-selector">
                  <legend className="sr-only">
                    {locale === "it" ? "Canali" : "Channels"}{" "}
                    {community.name}
                  </legend>
                  {community.channels.map((channel) => (
                    <label key={channel.id}>
                      <input
                        type="checkbox"
                        checked={
                          channelSelections[community.pubkey]?.includes(
                            channel.id,
                          ) ?? false
                        }
                        onChange={() =>
                          toggleChannel(community.pubkey, channel.id)
                        }
                      />
                      <span>
                        {channel.name} · {channel.mode}
                      </span>
                    </label>
                  ))}
                </fieldset>
                {(channelSelections[community.pubkey]?.length ?? 0) ===
                  0 && (
                  <small className="field-error">
                    {locale === "it"
                      ? "Seleziona almeno un canale."
                      : "Select at least one channel."}
                  </small>
                )}
              </div>
              <div className="campaign-community-actions">
                {allocationMode === "custom" && (
                  <label className="campaign-community-allocation">
                    <span className="sr-only">
                      {locale === "it" ? "Allocazione" : "Allocation"}{" "}
                      {community.name}
                    </span>
                    <input
                      aria-label={`${locale === "it" ? "Allocazione" : "Allocation"} ${community.name}`}
                      type="number"
                      min="0"
                      max="100"
                      value={allocations[community.pubkey] ?? 0}
                      onChange={(event) =>
                        setAllocations((current) => ({
                          ...current,
                          [community.pubkey]: Number(event.target.value),
                        }))
                      }
                    />
                    %
                  </label>
                )}
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`${locale === "it" ? "Rimuovi" : "Remove"} ${community.name}`}
                  onClick={() => removeCommunity(community.pubkey)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
        {allocationMode === "custom" && (
          <p
            className={`allocation-total ${allocationValid ? "valid" : "invalid"}`}
          >
            {allocationValid && <Check size={15} />}
            Totale: {allocationTotal}%
          </p>
        )}
      </section>

      {status && (
        <p className="form-notice form-notice-success" role="status">
          {status}
        </p>
      )}

      <div className="form-actions">
        <span>
          <LockKeyhole size={14} />{" "}
          {locale === "it"
            ? "Cifrata per l’npub ufficiale di Sats Agency"
            : "Encrypted for the official Sats Agency npub"}
        </span>
        <button
          className="button button-primary"
          type="submit"
          disabled={!allocationValid || !channelsValid || sending}
        >
          <Send size={16} />
          {sending
            ? locale === "it"
              ? "Cifratura e invio…"
              : "Encrypting and sending…"
            : locale === "it"
              ? "Firma e invia"
              : "Sign and send"}
        </button>
      </div>
    </form>
  );
}
