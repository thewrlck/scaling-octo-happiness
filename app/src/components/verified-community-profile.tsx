/* eslint-disable @next/next/no-img-element -- signed external media is rendered without an image proxy */
"use client";

import Link from "next/link";
import { Check, ExternalLink, Globe2, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import {
  fetchVerifiedProfileByEventId,
  type ProfileCandidate,
} from "@/nostr/public-profiles";
import { communityProfileSchema } from "@/schemas/community";

export function VerifiedCommunityProfile({ locale }: { locale: Locale }) {
  const [profile, setProfile] = useState<ProfileCandidate>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const eventId = new URL(window.location.href).searchParams.get("event");
    if (!eventId || !/^[a-f0-9]{64}$/.test(eventId)) {
      queueMicrotask(() => {
        setFailed(true);
        setLoading(false);
      });
      return;
    }

    if (process.env.NEXT_PUBLIC_E2E === "1") {
      let found: ProfileCandidate | undefined;
      try {
        const fixtures = JSON.parse(
          window.localStorage.getItem("satsagency-e2e-profiles") ?? "[]",
        ) as unknown[];
        for (const fixture of fixtures) {
          if (
            typeof fixture !== "object" ||
            fixture === null ||
            !("eventId" in fixture) ||
            fixture.eventId !== eventId
          ) {
            continue;
          }
          const content = Object.fromEntries(
            Object.entries(fixture).filter(
              ([key]) => key !== "eventId" && key !== "createdAt",
            ),
          );
          const result = communityProfileSchema.safeParse(content);
          if (result.success) {
            found = {
              ...result.data,
              verified: true,
              eventId,
              createdAt:
                "createdAt" in fixture &&
                typeof fixture.createdAt === "number"
                  ? fixture.createdAt
                  : 1,
            };
          }
        }
      } catch {
        // Invalid test fixtures are treated like a missing relay event.
      }
      queueMicrotask(() => {
        setProfile(found);
        setFailed(!found);
        setLoading(false);
      });
      return;
    }

    let disposed = false;
    void fetchVerifiedProfileByEventId(eventId)
      .then((result) => {
        if (disposed) return;
        setProfile(result ?? undefined);
        setFailed(!result);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="empty-state" role="status">
        {locale === "it"
          ? "Verifica del profilo sui relay…"
          : "Verifying the profile on relays…"}
      </div>
    );
  }

  if (failed || !profile) {
    return (
      <div className="empty-state">
        <h1>
          {locale === "it"
            ? "Profilo verificato non trovato"
            : "Verified profile not found"}
        </h1>
        <p>
          {locale === "it"
            ? "L’evento non è disponibile oppure la verifica Agency non è più valida."
            : "The event is unavailable or its Agency verification is no longer valid."}
        </p>
        <Link className="button button-secondary" href={`/${locale}/communities/`}>
          {locale === "it" ? "Torna alle community" : "Back to communities"}
        </Link>
      </div>
    );
  }

  return (
    <article className="profile-page">
      {profile.cover && (
        <div className="profile-cover">
          <img
            src={profile.cover.url}
            alt={profile.cover.alt ?? ""}
            loading="eager"
            referrerPolicy="no-referrer"
          />
        </div>
      )}
      <header className="profile-header">
        <div className="community-avatar profile-avatar">
          {profile.logo ? (
            <img
              src={profile.logo.url}
              alt={profile.logo.alt ?? `${profile.name} logo`}
              loading="eager"
              referrerPolicy="no-referrer"
            />
          ) : (
            profile.name.slice(0, 2).toUpperCase()
          )}
        </div>
        <div>
          <span className="verified-badge">
            <Check size={13} /> Verified
          </span>
          <h1>{profile.name}</h1>
          {profile.location && (
            <p className="community-location">
              <MapPin size={15} />
              {[profile.location.city, profile.location.country]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
        </div>
      </header>

      <p className="profile-summary">{profile.summary}</p>
      <div className="profile-layout">
        <section>
          <h2>{locale === "it" ? "La community" : "The community"}</h2>
          <p>{profile.description}</p>
          <div className="category-list profile-categories">
            {profile.categories.map((category) => (
              <span key={category}>{category}</span>
            ))}
          </div>
          <div className="profile-details">
            <p>
              <Globe2 size={16} />
              <span>
                {locale === "it" ? "Lingue" : "Languages"}:{" "}
                {profile.languages.join(", ")}
              </span>
            </p>
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer noopener"
              >
                <ExternalLink size={16} />
                {locale === "it" ? "Visita il sito" : "Visit website"}
              </a>
            )}
            {profile.publicContact && (
              <p>
                <span>
                  {locale === "it" ? "Contatto pubblico" : "Public contact"}:{" "}
                  <strong>{profile.publicContact}</strong>
                </span>
              </p>
            )}
          </div>
        </section>
        <aside>
          <h2>{locale === "it" ? "Canali e reach" : "Channels and reach"}</h2>
          <div className="profile-channels">
            {profile.channels.map((channel) => (
              <div key={channel.id}>
                <span>{channel.name}</span>
                <strong>
                  {new Intl.NumberFormat(locale).format(channel.reach)}{" "}
                  {channel.unit}
                </strong>
                <small>
                  {channel.type} · {channel.mode}
                  {channel.frequency ? ` · ${channel.frequency}` : ""}
                  {channel.geography ? ` · ${channel.geography}` : ""}
                </small>
                <div className="profile-channel-links">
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
                      {locale === "it" ? "Vedi prova" : "View proof"}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </article>
  );
}
