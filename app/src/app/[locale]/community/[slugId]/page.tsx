/* eslint-disable @next/next/no-img-element -- arbitrary signed profile media is exported without an image proxy */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, ExternalLink, Globe2, MapPin } from "lucide-react";
import profiles from "@/generated/public-profiles.json";
import { isLocale, locales } from "@/i18n/config";
import {
  communityProfileSchema,
  type CommunityProfile,
} from "@/schemas/community";
import { communityRouteId } from "@/lib/community-routes";
import { absoluteSiteUrl, siteConfig } from "@/config/site";

type GeneratedProfile = CommunityProfile & { eventId?: string };

function generatedProfiles(): GeneratedProfile[] {
  return (profiles as unknown[]).flatMap((profile) => {
    const content =
      typeof profile === "object" && profile !== null
        ? Object.fromEntries(
            Object.entries(profile).filter(([key]) => key !== "eventId"),
          )
        : profile;
    const result = communityProfileSchema.safeParse(content);
    const eventId =
      typeof profile === "object" &&
      profile !== null &&
      "eventId" in profile &&
      typeof profile.eventId === "string"
        ? profile.eventId
        : undefined;
    return result.success
      ? [{ ...result.data, eventId }]
      : [];
  });
}

export function generateStaticParams() {
  const items = generatedProfiles().flatMap((profile) =>
    locales.map((locale) => ({
      locale,
      slugId: communityRouteId(profile),
    })),
  );
  return items.length > 0
    ? items
    : locales.map((locale) => ({ locale, slugId: "__placeholder__" }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/community/[slugId]">): Promise<Metadata> {
  const { locale, slugId } = await params;
  const profile = generatedProfiles().find(
    (item) => communityRouteId(item) === slugId,
  );
  if (!profile || !isLocale(locale)) {
    return { robots: { index: false, follow: false } };
  }

  return {
    title: profile.name,
    description: profile.summary,
    robots: siteConfig.deploymentEnvironment === "beta"
      ? { index: false, follow: false }
      : profile.verified
      ? { index: true, follow: true }
      : { index: false, follow: true },
    alternates: {
      canonical: absoluteSiteUrl(`/${locale}/community/${slugId}/`),
      languages: {
        it: absoluteSiteUrl(`/it/community/${slugId}/`),
        en: absoluteSiteUrl(`/en/community/${slugId}/`),
      },
    },
  };
}

export default async function CommunityProfilePage({
  params,
}: PageProps<"/[locale]/community/[slugId]">) {
  const { locale, slugId } = await params;
  if (!isLocale(locale)) notFound();
  const profile = generatedProfiles().find(
    (item) => communityRouteId(item) === slugId,
  );
  if (!profile && slugId === "__placeholder__") {
    return (
      <div className="shell">
        <div className="empty-state" style={{ marginBlock: 80 }}>
          <h1>
            {locale === "it"
              ? "Nessun profilo verificato"
              : "No verified profiles"}
          </h1>
          <p>
            {locale === "it"
              ? "Questa pagina verrà sostituita automaticamente alla prossima sincronizzazione Nostr."
              : "This page will be replaced automatically during the next Nostr sync."}
          </p>
        </div>
      </div>
    );
  }
  if (!profile) notFound();

  return (
    <article className="shell profile-page">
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
          {profile.verified ? (
            <span className="verified-badge">
              <Check size={13} /> Verified
            </span>
          ) : (
            <span className="unverified-badge">
              {locale === "it" ? "Non verificata" : "Unverified"}
            </span>
          )}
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
                  {channel.mode} ·{" "}
                  {new Date(channel.updatedAt * 1000).toLocaleDateString(locale)}
                </small>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </article>
  );
}
