"use client";

import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Plus, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { useSigner } from "@/nostr/signer-context";
import { createCommunityProfileEvent } from "@/nostr/community-events";
import { publishToRelays } from "@/nostr/publish";
import { siteConfig } from "@/config/site";
import { protocolNamespace, protocolSchemas } from "@/config/protocol";
import { uploadToBlossom } from "@/nostr/blossom";
import {
  communityProfileContentSchema,
} from "@/schemas/community";
import { unixNow } from "@/lib/time";
import {
  fetchCommunityVerificationStates,
  fetchLatestProfileForAuthor,
  type ProfileCandidate,
} from "@/nostr/public-profiles";

type ProfileForm = {
  name: string;
  slug: string;
  summary: string;
  description: string;
  city: string;
  country: string;
  languages: string;
  categories: string;
  website: string;
  publicContact: string;
  logoUrl: string;
  coverUrl: string;
  channels: Array<{
    name: string;
    type:
      | "nostr"
      | "youtube"
      | "podcast"
      | "newsletter"
      | "telegram"
      | "meetup"
      | "event"
      | "website"
      | "other";
    mode: "online" | "offline" | "hybrid";
    reach: number;
    unit: string;
    url: string;
    proofUrl: string;
  }>;
};

const draftKey = (pubkey: string) =>
  `${protocolNamespace}-community-draft:${pubkey}`;

const defaults: ProfileForm = {
  name: "",
  slug: "",
  summary: "",
  description: "",
  city: "",
  country: "IT",
  languages: "it",
  categories: "",
  website: "",
  publicContact: "",
  logoUrl: "",
  coverUrl: "",
  channels: [
    {
      name: "",
      type: "nostr",
      mode: "online",
      reach: 0,
      unit: "follower",
      url: "",
      proofUrl: "",
    },
  ],
};

function profileToForm(profile: ProfileCandidate): ProfileForm {
  return {
    name: profile.name,
    slug: profile.slug,
    summary: profile.summary,
    description: profile.description,
    city: profile.location?.city ?? "",
    country: profile.location?.country ?? "IT",
    languages: profile.languages.join(", "),
    categories: profile.categories.join(", "),
    website: profile.website ?? "",
    publicContact: profile.publicContact ?? "",
    logoUrl: profile.logo?.url ?? "",
    coverUrl: profile.cover?.url ?? "",
    channels: profile.channels.map((channel) => ({
      name: channel.name,
      type: channel.type,
      mode: channel.mode,
      reach: channel.reach,
      unit: channel.unit,
      url: channel.url ?? "",
      proofUrl: channel.proofUrl ?? "",
    })),
  };
}

export function ProfileEditor({ locale }: { locale: Locale }) {
  const signer = useSigner();
  const [status, setStatus] = useState<
    { type: "success" | "error"; message: string } | undefined
  >();
  const [publishing, setPublishing] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "cover">();
  const [profileReady, setProfileReady] = useState(false);
  const [publication, setPublication] = useState<{
    eventId: string;
    status: "pending" | "verified" | "suspended";
  }>();
  const [profileLoadError, setProfileLoadError] = useState(false);
  const form = useForm<ProfileForm>({ defaultValues: defaults });
  const resetForm = form.reset;
  const watchForm = form.watch;
  const channels = useFieldArray({ control: form.control, name: "channels" });

  useEffect(() => {
    const pubkey = signer.session?.pubkey;
    if (!pubkey) {
      queueMicrotask(() => {
        setProfileReady(false);
        setPublication(undefined);
      });
      return;
    }

    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    const key = draftKey(pubkey);

    async function initialize() {
      let saved: ProfileForm | undefined;
      const stored = window.localStorage.getItem(key);
      if (stored) {
        try {
          saved = JSON.parse(stored) as ProfileForm;
        } catch {
          window.localStorage.removeItem(key);
        }
      }

      try {
        if (process.env.NEXT_PUBLIC_E2E !== "1") {
          const [profile, states] = await Promise.all([
            fetchLatestProfileForAuthor(pubkey!),
            fetchCommunityVerificationStates(),
          ]);
          if (disposed) return;
          if (profile) {
            setPublication({
              eventId: profile.eventId,
              status: states[profile.eventId] ?? "pending",
            });
            resetForm(saved ?? profileToForm(profile));
          } else {
            setPublication(undefined);
            resetForm(saved ?? defaults);
          }
        } else {
          const fixture = JSON.parse(
            window.localStorage.getItem(
              "satsagency-e2e-published-community-profile",
            ) ?? "null",
          ) as
            | {
                profile: ProfileCandidate;
                status: "pending" | "verified" | "suspended";
              }
            | null;
          if (fixture && fixture.profile.pubkey === pubkey) {
            setPublication({
              eventId: fixture.profile.eventId,
              status: fixture.status,
            });
            resetForm(saved ?? profileToForm(fixture.profile));
          } else {
            resetForm(saved ?? defaults);
          }
        }
      } catch {
        if (disposed) return;
        setProfileLoadError(true);
        resetForm(saved ?? defaults);
      }

      if (disposed) return;
      setProfileReady(true);
      // React Hook Form exposes a subscription API intentionally used for local drafts.
      // eslint-disable-next-line react-hooks/incompatible-library
      const subscription = watchForm((value) => {
        window.localStorage.setItem(key, JSON.stringify(value));
      });
      unsubscribe = () => subscription.unsubscribe();
    }

    void initialize();
    return () => {
      disposed = true;
      unsubscribe?.();
    };
    // React Hook Form reset/watch methods are stable; identity changes are the
    // only reason to rebuild the relay-backed form state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signer.session?.pubkey]);

  async function publish(values: ProfileForm) {
    if (!signer.session) return;
    setPublishing(true);
    setStatus(undefined);

    try {
      const profile = communityProfileContentSchema.parse({
        schema: protocolSchemas.community,
        version: 1 as const,
        pubkey: signer.session.pubkey,
        name: values.name,
        slug: values.slug,
        summary: values.summary,
        description: values.description,
        languages: values.languages
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        location: {
          city: values.city || undefined,
          country: values.country.toUpperCase(),
        },
        categories: values.categories
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        website: values.website || undefined,
        publicContact: values.publicContact || undefined,
        logo: values.logoUrl
          ? { url: values.logoUrl, alt: `${values.name} logo` }
          : undefined,
        cover: values.coverUrl
          ? { url: values.coverUrl, alt: `${values.name} cover` }
          : undefined,
        channels: values.channels.map((channel, index) => ({
          id: `channel-${index + 1}`,
          type: channel.type,
          mode: channel.mode,
          name: channel.name,
          url: channel.url || undefined,
          reach: Number(channel.reach),
          unit: channel.unit,
          updatedAt: unixNow(),
          proofUrl: channel.proofUrl || undefined,
        })),
      });
      const signed = await signer.signEvent(
        createCommunityProfileEvent(profile),
      );
      const result = await publishToRelays(signed, siteConfig.publicRelays);
      window.localStorage.removeItem(draftKey(signer.session.pubkey));
      setPublication({ eventId: signed.id, status: "pending" });
      setStatus({
        type: "success",
        message:
          locale === "it"
            ? `Profilo firmato e pubblicato su ${result.accepted} relay. Ora è in attesa di verifica.`
            : `Profile signed and published to ${result.accepted} relays. It is now awaiting verification.`,
      });
    } catch (cause) {
      setStatus({
        type: "error",
        message:
          cause instanceof Error
            ? cause.message
            : locale === "it"
              ? "Pubblicazione non riuscita."
              : "Publishing failed.",
      });
    } finally {
      setPublishing(false);
    }
  }

  async function uploadMedia(file: File, target: "logo" | "cover") {
    setUploading(target);
    setStatus(undefined);
    try {
      const descriptor = await uploadToBlossom({
        file,
        server: siteConfig.blossomFallback,
        signEvent: signer.signEvent,
      });
      form.setValue(target === "logo" ? "logoUrl" : "coverUrl", descriptor.url, {
        shouldDirty: true,
      });
      setStatus({
        type: "success",
        message:
          locale === "it"
            ? `Media caricato su Blossom e verificato: ${descriptor.sha256.slice(0, 12)}…`
            : `Media uploaded to Blossom and verified: ${descriptor.sha256.slice(0, 12)}…`,
      });
    } catch (cause) {
      setStatus({
        type: "error",
        message: cause instanceof Error ? cause.message : "Upload failed",
      });
    } finally {
      setUploading(undefined);
    }
  }

  if (!signer.session) {
    return (
      <div className="auth-gate">
        <h2>
          {locale === "it"
            ? "Collega la tua identità per continuare"
            : "Connect your identity to continue"}
        </h2>
        <p>
          {locale === "it"
            ? "Il profilo sarà firmato dalla chiave della community."
            : "The profile will be signed by the community key."}
        </p>
        <Link className="button button-primary" href={`/${locale}/connect/`}>
          {locale === "it" ? "Collega Nostr" : "Connect Nostr"}
        </Link>
      </div>
    );
  }

  return (
    <form className="editor-form" onSubmit={form.handleSubmit(publish)}>
      {!profileReady && (
        <p className="form-notice" role="status">
          {locale === "it"
            ? "Caricamento del profilo pubblicato…"
            : "Loading published profile…"}
        </p>
      )}
      {publication && (
        <div className="profile-publication-state" role="status">
          <strong className="profile-publication-title">
            {locale === "it" ? "Profilo pubblicato" : "Published profile"}
          </strong>
          <span aria-hidden="true" className="profile-publication-separator">
            ·
          </span>
          <span className="profile-publication-status">
            {publication.status === "verified"
              ? locale === "it"
                ? "Verificato da Sats Agency"
                : "Verified by Sats Agency"
              : publication.status === "suspended"
                ? locale === "it"
                  ? "Verifica sospesa"
                  : "Verification suspended"
                : locale === "it"
                  ? "In attesa di verifica"
                  : "Awaiting verification"}
          </span>
          <span aria-hidden="true" className="profile-publication-separator">
            ·
          </span>
          <small>
            {locale === "it" ? "Evento" : "Event"}:{" "}
            <code>{publication.eventId.slice(0, 12)}…</code>
          </small>
        </div>
      )}
      {profileLoadError && (
        <p className="form-notice form-notice-error" role="alert">
          {locale === "it"
            ? "Relay non raggiungibile: stai modificando solo la bozza locale."
            : "Relay unavailable: you are editing the local draft only."}
        </p>
      )}
      <section className="form-section">
        <div className="form-section-heading">
          <span>01</span>
          <div>
            <h2>{locale === "it" ? "Identità" : "Identity"}</h2>
            <p>
              {locale === "it"
                ? "Le informazioni principali mostrate nella bacheca."
                : "The core information shown on the board."}
            </p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>{locale === "it" ? "Nome community" : "Community name"}</span>
            <input
              {...form.register("name", { required: true })}
              placeholder="Bitcoin Milano"
            />
          </label>
          <label className="field">
            <span>Slug</span>
            <input
              {...form.register("slug", {
                required: true,
                pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
              })}
              placeholder="bitcoin-milano"
            />
          </label>
          <label className="field field-wide">
            <span>Summary</span>
            <input
              {...form.register("summary", {
                required: true,
                minLength: 20,
              })}
              placeholder={
                locale === "it"
                  ? "Una frase che descrive la community"
                  : "One sentence describing the community"
              }
            />
          </label>
          <label className="field field-wide">
            <span>{locale === "it" ? "Descrizione" : "Description"}</span>
            <textarea
              {...form.register("description", {
                required: true,
                minLength: 40,
              })}
            />
          </label>
          <label className="field">
            <span>{locale === "it" ? "Città" : "City"}</span>
            <input {...form.register("city")} />
          </label>
          <label className="field">
            <span>{locale === "it" ? "Paese" : "Country"}</span>
            <input
              {...form.register("country", {
                required: true,
                minLength: 2,
                maxLength: 2,
              })}
            />
          </label>
          <label className="field">
            <span>
              {locale === "it" ? "Lingue, separate da virgola" : "Languages"}
            </span>
            <input {...form.register("languages", { required: true })} />
          </label>
          <label className="field">
            <span>
              {locale === "it" ? "Categorie, separate da virgola" : "Categories"}
            </span>
            <input {...form.register("categories", { required: true })} />
          </label>
          <label className="field">
            <span>{locale === "it" ? "Sito web" : "Website"}</span>
            <input type="url" {...form.register("website")} />
          </label>
          <label className="field">
            <span>
              {locale === "it" ? "Contatto pubblico" : "Public contact"}
            </span>
            <input
              {...form.register("publicContact", { maxLength: 160 })}
            />
          </label>
          <label className="field">
            <span>Logo URL</span>
            <input type="url" {...form.register("logoUrl")} />
          </label>
          <label className="field">
            <span>Cover URL</span>
            <input type="url" {...form.register("coverUrl")} />
          </label>
          <label className="field file-field">
            <span>
              {locale === "it" ? "Carica logo su Blossom" : "Upload logo to Blossom"}
            </span>
            <input
              aria-label={locale === "it" ? "File logo" : "Logo file"}
              type="file"
              accept="image/*"
              disabled={Boolean(uploading)}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadMedia(file, "logo");
              }}
            />
            {uploading === "logo" && <small>Upload…</small>}
          </label>
          <label className="field file-field">
            <span>
              {locale === "it" ? "Carica cover su Blossom" : "Upload cover to Blossom"}
            </span>
            <input
              aria-label={locale === "it" ? "File cover" : "Cover file"}
              type="file"
              accept="image/*"
              disabled={Boolean(uploading)}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadMedia(file, "cover");
              }}
            />
            {uploading === "cover" && <small>Upload…</small>}
          </label>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <span>02</span>
          <div>
            <h2>{locale === "it" ? "Canali e reach" : "Channels and reach"}</h2>
            <p>
              {locale === "it"
                ? "Non sommiamo audience diverse: ogni canale mantiene la propria metrica."
                : "We do not add different audiences: every channel keeps its own metric."}
            </p>
          </div>
        </div>
        <div className="channel-editor-list">
          {channels.fields.map((channel, index) => (
            <fieldset key={channel.id} className="channel-editor">
              <legend>
                {locale === "it" ? "Canale" : "Channel"} {index + 1}
              </legend>
              <button
                className="icon-button channel-remove"
                type="button"
                onClick={() => channels.remove(index)}
                aria-label={locale === "it" ? "Rimuovi canale" : "Remove channel"}
                disabled={channels.fields.length === 1}
              >
                <Trash2 size={16} />
              </button>
              <div className="form-grid">
                <label className="field">
                  <span>{locale === "it" ? "Nome canale" : "Channel name"}</span>
                  <input
                    {...form.register(`channels.${index}.name`, {
                      required: true,
                    })}
                  />
                </label>
                <label className="field">
                  <span>{locale === "it" ? "Tipo" : "Type"}</span>
                  <select {...form.register(`channels.${index}.type`)}>
                    {[
                      "nostr",
                      "youtube",
                      "podcast",
                      "newsletter",
                      "telegram",
                      "meetup",
                      "event",
                      "website",
                      "other",
                    ].map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Mode</span>
                  <select {...form.register(`channels.${index}.mode`)}>
                    <option value="online">online</option>
                    <option value="offline">offline</option>
                    <option value="hybrid">hybrid</option>
                  </select>
                </label>
                <label className="field">
                  <span>Reach</span>
                  <input
                    type="number"
                    min="0"
                    {...form.register(`channels.${index}.reach`, {
                      required: true,
                      valueAsNumber: true,
                    })}
                  />
                </label>
                <label className="field">
                  <span>{locale === "it" ? "Unità" : "Unit"}</span>
                  <input
                    {...form.register(`channels.${index}.unit`, {
                      required: true,
                    })}
                  />
                </label>
                <label className="field">
                  <span>URL</span>
                  <input type="url" {...form.register(`channels.${index}.url`)} />
                </label>
                <label className="field field-wide">
                  <span>
                    {locale === "it"
                      ? "URL prova (opzionale)"
                      : "Proof URL (optional)"}
                  </span>
                  <input
                    type="url"
                    {...form.register(`channels.${index}.proofUrl`)}
                  />
                </label>
              </div>
            </fieldset>
          ))}
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => channels.append(defaults.channels[0])}
        >
          <Plus size={16} />
          {locale === "it" ? "Aggiungi canale" : "Add channel"}
        </button>
      </section>

      {status && (
        <p
          className={`form-notice form-notice-${status.type}`}
          role="status"
        >
          {status.message}
        </p>
      )}

      <div className="form-actions">
        <span>
          {locale === "it"
            ? "Il signer mostrerà una richiesta di firma."
            : "Your signer will display a signing request."}
        </span>
        <button
          className="button button-primary"
          type="submit"
          disabled={publishing}
        >
          <Send size={16} />
          {publishing
            ? locale === "it"
              ? "Pubblicazione…"
              : "Publishing…"
            : locale === "it"
              ? "Firma e pubblica"
              : "Sign and publish"}
        </button>
      </div>
    </form>
  );
}
