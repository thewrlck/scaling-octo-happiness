import type { Metadata } from "next";
import { absoluteSiteUrl } from "@/config/site";
import { notFound } from "next/navigation";
import { LocalDataControls } from "@/components/local-data-controls";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: "Privacy",
    description:
      locale === "it"
        ? "Come Sats Agency gestisce dati Nostr pubblici, messaggi cifrati e storage locale."
        : "How Sats Agency handles public Nostr data, encrypted messages and local storage.",
    alternates: {
      canonical: absoluteSiteUrl(`/${locale}/privacy/`),
      languages: {
        it: absoluteSiteUrl("/it/privacy/"),
        en: absoluteSiteUrl("/en/privacy/"),
      },
    },
  };
}

export default async function PrivacyPage({
  params,
}: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <article className="shell legal-page">
      <header className="page-hero">
        <p className="eyebrow">PRIVACY</p>
        <h1>{locale === "it" ? "Privacy essenziale" : "Essential privacy"}</h1>
        <p>
          {locale === "it"
            ? "Questa informativa descrive l’architettura tecnica dell’MVP e dovrà essere revisionata prima del lancio commerciale."
            : "This notice describes the MVP technical architecture and must be reviewed before commercial launch."}
        </p>
      </header>
      <section>
        <h2>{locale === "it" ? "Dati pubblici" : "Public data"}</h2>
        <p>
          {locale === "it"
            ? "Profili community, canali e reach vengono pubblicati come eventi firmati sui relay Nostr scelti dall’app e dall’utente."
            : "Community profiles, channels and reach are published as signed events on relays selected by the app and user."}
        </p>
        <p>
          {locale === "it"
            ? "Logo e cover pubblici vengono caricati direttamente dall’URL dichiarato dalla community, senza inviare il referrer della pagina. Il server che ospita il media può comunque ricevere l’indirizzo IP del visitatore."
            : "Public logos and covers are loaded directly from the URL declared by the community without sending the page referrer. The media host may still receive the visitor’s IP address."}
        </p>
        <h2>{locale === "it" ? "Dati cifrati" : "Encrypted data"}</h2>
        <p>
          {locale === "it"
            ? "Campagne, contatti sponsor e negoziazioni sono cifrati per i destinatari tramite NIP-44 e NIP-59."
            : "Campaigns, sponsor contacts and negotiations are encrypted for recipients through NIP-44 and NIP-59."}
        </p>
        <h2>{locale === "it" ? "Dati locali" : "Local data"}</h2>
        <p>
          {locale === "it"
            ? "Sessione signer, preferenze, cache e bozze possono essere conservate nel browser e cancellate dall’utente."
            : "Signer sessions, preferences, cache and drafts may be stored in the browser and deleted by the user."}
        </p>
        <h2>Analytics</h2>
        <p>
          {locale === "it"
            ? "Il sito usa Plausible, uno strumento senza cookie per statistiche aggregate. Il browser carica lo script da plausible.io senza creare profili individuali."
            : "The site uses Plausible, a cookieless tool for aggregate statistics. The browser loads its script from plausible.io without creating individual profiles."}
        </p>
        <LocalDataControls locale={locale} />
      </section>
    </article>
  );
}
