/* eslint-disable @next/next/no-img-element -- signed external media is reviewed without an image proxy */
"use client";

import Link from "next/link";
import { Check, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { siteConfig } from "@/config/site";
import { useSigner } from "@/nostr/signer-context";
import {
  fetchCommunityVerificationStates,
  fetchProfileCandidateByEventId,
  type ProfileCandidate,
} from "@/nostr/public-profiles";
import { createCommunityVerificationEvent } from "@/nostr/verification-events";
import { publishToRelays } from "@/nostr/publish";

export function AgencyCommunityReview({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [candidate, setCandidate] = useState<ProfileCandidate>();
  const [verificationState, setVerificationState] = useState<
    "verified" | "suspended"
  >();
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const authorized =
    signer.session?.pubkey === siteConfig.agencyPubkey &&
    signer.session.type !== "nip55";

  useEffect(() => {
    if (!authorized) return;
    const eventId = new URL(window.location.href).searchParams.get("event");
    if (!eventId || !/^[a-f0-9]{64}$/.test(eventId)) {
      queueMicrotask(() => setLoading(false));
      return;
    }

    if (process.env.NEXT_PUBLIC_E2E === "1") {
      const fixture = JSON.parse(
        window.localStorage.getItem("satsagency-e2e-agency") ?? "{}",
      ) as {
        candidates?: ProfileCandidate[];
        verificationStates?: Record<string, "verified" | "suspended">;
      };
      queueMicrotask(() => {
        setCandidate(
          fixture.candidates?.find((item) => item.eventId === eventId),
        );
        setVerificationState(fixture.verificationStates?.[eventId]);
        setLoading(false);
      });
      return;
    }

    let disposed = false;
    void Promise.all([
      fetchProfileCandidateByEventId(eventId),
      fetchCommunityVerificationStates(),
    ])
      .then(([profile, states]) => {
        if (disposed) return;
        setCandidate(profile ?? undefined);
        setVerificationState(states[eventId]);
      })
      .catch(() => {
        if (!disposed) {
          setNotice(
            locale === "it"
              ? "Impossibile leggere il profilo dal relay."
              : "Could not read the profile from the relay.",
          );
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [authorized, locale]);

  async function attest(status: "verified" | "suspended") {
    if (!candidate) return;
    setNotice("");
    try {
      const event = await signer.signEvent(
        createCommunityVerificationEvent({
          profileEventId: candidate.eventId,
          communityPubkey: candidate.pubkey,
          status,
        }),
      );
      const result = await publishToRelays(event, siteConfig.publicRelays);
      setVerificationState(status);
      setNotice(
        locale === "it"
          ? `Attestazione ${status === "verified" ? "pubblicata" : "sospesa"} su ${result.accepted} relay.`
          : `Attestation ${status === "verified" ? "published" : "suspended"} on ${result.accepted} relays.`,
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Attestation failed");
    }
  }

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
      </div>
    );
  }

  if (loading) {
    return (
      <p className="form-notice" role="status">
        {locale === "it" ? "Caricamento evento firmato…" : "Loading signed event…"}
      </p>
    );
  }

  if (!candidate) {
    return (
      <div className="auth-gate">
        <h2>{locale === "it" ? "Profilo non trovato" : "Profile not found"}</h2>
        <p>
          {locale === "it"
            ? "L’evento non esiste, non è valido o non è un profilo community."
            : "The event does not exist, is invalid or is not a community profile."}
        </p>
        <Link
          className="button button-secondary"
          href={`/${locale}/dashboard/agency/`}
        >
          {locale === "it" ? "Torna alle candidature" : "Back to reviews"}
        </Link>
      </div>
    );
  }

  return (
    <article className="agency-review-page">
      <div className="agency-review-toolbar">
        <Link href={`/${locale}/dashboard/agency/`}>
          ← {locale === "it" ? "Candidature" : "Reviews"}
        </Link>
        <div className="review-actions">
          <button
            className={`button ${
              verificationState === "verified"
                ? "button-secondary"
                : "button-primary"
            }`}
            type="button"
            disabled={verificationState === "verified"}
            onClick={() => attest("verified")}
          >
            <Check size={16} />
            {verificationState === "verified"
              ? locale === "it"
                ? "Verificata"
                : "Verified"
              : locale === "it"
                ? "Verifica profilo"
                : "Verify profile"}
          </button>
          {verificationState === "verified" && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => attest("suspended")}
            >
              {locale === "it" ? "Sospendi verifica" : "Suspend verification"}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p className="form-notice form-notice-success" role="status">
          {notice}
        </p>
      )}

      <header className="agency-review-header">
        <p className="eyebrow">
          {locale === "it" ? "REVISIONE COMMUNITY" : "COMMUNITY REVIEW"}
        </p>
        <h1>{candidate.name}</h1>
        <p>{candidate.summary}</p>
      </header>

      <div className="review-details">
        {(candidate.logo || candidate.cover) && (
          <div className="review-media">
            {candidate.logo && (
              <a
                href={candidate.logo.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                <img
                  src={candidate.logo.url}
                  alt={candidate.logo.alt ?? `${candidate.name} logo`}
                  referrerPolicy="no-referrer"
                />
                <span>Logo</span>
              </a>
            )}
            {candidate.cover && (
              <a
                href={candidate.cover.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                <img
                  src={candidate.cover.url}
                  alt={candidate.cover.alt ?? `${candidate.name} cover`}
                  referrerPolicy="no-referrer"
                />
                <span>Cover</span>
              </a>
            )}
          </div>
        )}

        <div className="review-detail-grid">
          <div>
            <h2>
              {locale === "it" ? "Descrizione completa" : "Full description"}
            </h2>
            <p>{candidate.description}</p>
          </div>
          <dl>
            <div>
              <dt>Slug</dt>
              <dd>{candidate.slug}</dd>
            </div>
            <div>
              <dt>{locale === "it" ? "Posizione" : "Location"}</dt>
              <dd>
                {[candidate.location?.city, candidate.location?.country]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt>{locale === "it" ? "Lingue" : "Languages"}</dt>
              <dd>{candidate.languages.join(", ")}</dd>
            </div>
            <div>
              <dt>{locale === "it" ? "Categorie" : "Categories"}</dt>
              <dd>{candidate.categories.join(", ")}</dd>
            </div>
            <div>
              <dt>{locale === "it" ? "Sito web" : "Website"}</dt>
              <dd>
                {candidate.website ? (
                  <a
                    href={candidate.website}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {candidate.website}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>
                {locale === "it" ? "Contatto pubblico" : "Public contact"}
              </dt>
              <dd>{candidate.publicContact ?? "—"}</dd>
            </div>
          </dl>
        </div>

        <section className="review-channels">
          <h2>
            {locale === "it" ? "Canali dichiarati" : "Declared channels"}
          </h2>
          {candidate.channels.map((channel) => (
            <article key={channel.id}>
              <div>
                <h3>{channel.name}</h3>
                <p>
                  {channel.type} · {channel.mode}
                </p>
              </div>
              <dl>
                <div>
                  <dt>Reach</dt>
                  <dd>
                    {new Intl.NumberFormat(locale).format(channel.reach)}{" "}
                    {channel.unit}
                  </dd>
                </div>
                <div>
                  <dt>{locale === "it" ? "Frequenza" : "Frequency"}</dt>
                  <dd>{channel.frequency ?? "—"}</dd>
                </div>
                <div>
                  <dt>{locale === "it" ? "Geografia" : "Geography"}</dt>
                  <dd>{channel.geography ?? "—"}</dd>
                </div>
                <div>
                  <dt>{locale === "it" ? "Aggiornato" : "Updated"}</dt>
                  <dd>
                    {new Intl.DateTimeFormat(locale).format(
                      new Date(channel.updatedAt * 1000),
                    )}
                  </dd>
                </div>
              </dl>
              <div className="review-channel-links">
                {channel.url && (
                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {locale === "it" ? "Apri canale" : "Open channel"}
                  </a>
                )}
                {channel.proofUrl && (
                  <a
                    href={channel.proofUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {locale === "it" ? "Apri prova" : "Open proof"}
                  </a>
                )}
              </div>
            </article>
          ))}
        </section>

        <dl className="review-cryptographic-data">
          <div>
            <dt>Pubkey</dt>
            <dd>
              <code>{candidate.pubkey}</code>
            </dd>
          </div>
          <div>
            <dt>Event ID</dt>
            <dd>
              <code>{candidate.eventId}</code>
            </dd>
          </div>
          <div>
            <dt>Kind</dt>
            <dd>{siteConfig.communityProfileKind}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
