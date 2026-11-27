"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, MapPin, Search, Users } from "lucide-react";
import { fetchVerifiedProfiles } from "@/nostr/public-profiles";
import type { ProfileCandidate } from "@/nostr/public-profiles";
import {
  communityProfileSchema,
  type CommunityProfile,
} from "@/schemas/community";
import type { Locale } from "@/i18n/config";
import { communityRouteId } from "@/lib/community-routes";
import { serializeCampaignSelection } from "@/lib/campaign-selection";

function formatReach(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

export function CommunityBoard({
  locale,
  initialProfiles = [],
}: {
  locale: Locale;
  initialProfiles?: BoardProfile[];
}) {
  const [profiles, setProfiles] = useState<BoardProfile[]>(initialProfiles);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"all" | "online" | "offline">("all");
  const [selected, setSelected] = useState<string[]>([]);
  const indexablePubkeys = useMemo(
    () => new Set(initialProfiles.map((profile) => profile.pubkey)),
    [initialProfiles],
  );
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const isE2E = process.env.NEXT_PUBLIC_E2E === "1";

    const e2eProfiles = isE2E
      ? (() => {
          try {
            const value = JSON.parse(
              window.localStorage.getItem("satsagency-e2e-profiles") ?? "[]",
            );
            if (!Array.isArray(value)) return [];
            return value.flatMap((profile: unknown) => {
              const eventId =
                typeof profile === "object" &&
                profile !== null &&
                "eventId" in profile &&
                typeof profile.eventId === "string"
                  ? profile.eventId
                  : undefined;
              const content =
                typeof profile === "object" && profile !== null
                  ? Object.fromEntries(
                      Object.entries(profile).filter(
                        ([key]) => key !== "eventId" && key !== "createdAt",
                      ),
                    )
                  : profile;
              const result = communityProfileSchema.safeParse(content);
              return result.success ? [{ ...result.data, eventId }] : [];
            });
          } catch {
            return [];
          }
        })()
      : [];

    (isE2E
      ? Promise.resolve(e2eProfiles)
      : fetchVerifiedProfiles().then((items) =>
          items.length > 0 ? items : initialProfiles,
        ))
      .catch(() => initialProfiles)
      .then((items) => {
        if (active) setProfiles(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialProfiles]);

  const filtered = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    return profiles.filter((profile) => {
      const matchesText =
        !normalized ||
        [
          profile.name,
          profile.summary,
          profile.location?.city,
          ...profile.categories,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      const matchesMode =
        mode === "all" ||
        profile.channels.some(
          (channel) => channel.mode === mode || channel.mode === "hybrid",
        );
      return matchesText && matchesMode;
    });
  }, [mode, profiles, query]);

  function toggleSelection(pubkey: string) {
    setSelected((current) =>
      current.includes(pubkey)
        ? current.filter((item) => item !== pubkey)
        : [...current, pubkey],
    );
  }

  function startCampaign() {
    window.localStorage.setItem(
      "satsagency-campaign-selection",
      serializeCampaignSelection(
        profiles
          .filter((profile) => selected.includes(profile.pubkey))
          .map(({ eventId: _eventId, createdAt: _createdAt, ...profile }) => {
            void _eventId;
            void _createdAt;
            return profile;
          }),
      ),
    );
    router.push(`/${locale}/dashboard/campaigns/new/`);
  }

  return (
    <div className="board">
      <div className="board-toolbar">
        <label className="search-field">
          <Search size={18} />
          <span className="sr-only">
            {locale === "it" ? "Cerca community" : "Search communities"}
          </span>
          <input
            type="search"
            placeholder={
              locale === "it"
                ? "Cerca per nome, città o categoria"
                : "Search by name, city or category"
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="filter-group" aria-label="Channel mode">
          {(["all", "online", "offline"] as const).map((value) => (
            <button
              key={value}
              className={mode === value ? "filter-active" : ""}
              type="button"
              onClick={() => setMode(value)}
            >
              {value === "all"
                ? locale === "it"
                  ? "Tutte"
                  : "All"
                : value}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="empty-state" role="status">
          {locale === "it"
            ? "Sincronizzazione con i relay…"
            : "Syncing with relays…"}
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h2>
            {locale === "it"
              ? "Nessuna community trovata"
              : "No communities found"}
          </h2>
          <p>
            {locale === "it"
              ? "Modifica i filtri oppure riprova quando nuovi profili saranno verificati."
              : "Change the filters or try again when new profiles are verified."}
          </p>
        </div>
      ) : (
        <div className="community-grid">
          {filtered.map((profile) => {
            const isSelected = selected.includes(profile.pubkey);
            return (
              <article className="community-card" key={profile.pubkey}>
                <div className="community-card-top">
                  <div className="community-avatar" aria-hidden="true">
                    {profile.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="verified-badge">
                    <Check size={13} /> Verified
                  </span>
                </div>
                <div>
                  <p className="community-location">
                    <MapPin size={14} />
                    {[profile.location?.city, profile.location?.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <h2>{profile.name}</h2>
                  <p className="community-summary">{profile.summary}</p>
                </div>
                <div className="category-list">
                  {profile.categories.slice(0, 3).map((category) => (
                    <span key={category}>{category}</span>
                  ))}
                </div>
                <div className="channel-list">
                  {profile.channels.map((channel) => (
                    <div key={channel.id}>
                      <span>{channel.name}</span>
                      <strong>
                        {formatReach(channel.reach, locale)} {channel.unit}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="community-card-actions">
                  {(indexablePubkeys.has(profile.pubkey) ||
                    profile.eventId) && (
                    <Link
                      className="button button-secondary"
                      href={
                        indexablePubkeys.has(profile.pubkey)
                          ? `/${locale}/community/${communityRouteId(profile)}/`
                          : `/${locale}/community/?event=${profile.eventId}`
                      }
                    >
                      {locale === "it" ? "Vedi profilo" : "View profile"}
                    </Link>
                  )}
                  <button
                    className={`button ${isSelected ? "button-violet" : "button-secondary"}`}
                    type="button"
                    onClick={() => toggleSelection(profile.pubkey)}
                    aria-pressed={isSelected}
                  >
                    {isSelected ? <Check size={16} /> : <Users size={16} />}
                    {isSelected
                      ? locale === "it"
                        ? "Selezionata"
                        : "Selected"
                      : locale === "it"
                        ? "Aggiungi alla campagna"
                        : "Add to campaign"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selected.length > 0 && (
        <div className="selection-bar" role="region" aria-label="Campaign selection">
          <span>
            <strong>{selected.length}</strong>{" "}
            {locale === "it"
              ? selected.length === 1
                ? "community selezionata"
                : "community selezionate"
              : selected.length === 1
                ? "community selected"
                : "communities selected"}
          </span>
          <button
            className="button button-primary button-small"
            type="button"
            onClick={startCampaign}
          >
            {locale === "it" ? "Crea campagna" : "Create campaign"}
          </button>
        </div>
      )}
    </div>
  );
}

type BoardProfile = CommunityProfile &
  Partial<Pick<ProfileCandidate, "eventId" | "createdAt">>;
