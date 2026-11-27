import type { Metadata } from "next";
import { absoluteSiteUrl } from "@/config/site";
import { notFound } from "next/navigation";
import { ConnectPanel } from "@/components/connect-panel";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/connect">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "it" ? "Collega Nostr" : "Connect Nostr",
    description:
      locale === "it"
        ? "Collega un signer NIP-46 o NIP-07 senza condividere la tua chiave privata."
        : "Connect a NIP-46 or NIP-07 signer without sharing your private key.",
    alternates: {
      canonical: absoluteSiteUrl(`/${locale}/connect/`),
      languages: {
        it: absoluteSiteUrl("/it/connect/"),
        en: absoluteSiteUrl("/en/connect/"),
      },
    },
  };
}

export default async function ConnectPage({
  params,
}: PageProps<"/[locale]/connect">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell narrow-shell">
      <header className="page-hero centered-hero">
        <p className="eyebrow">NOSTR SIGN-IN</p>
        <h1>
          {locale === "it"
            ? "La tua identità resta tua."
            : "Your identity stays yours."}
        </h1>
        <p>
          {locale === "it"
            ? "Sats Agency chiede al tuo signer soltanto le firme necessarie. Non inserire mai una nsec."
            : "Sats Agency only asks your signer for the signatures it needs. Never paste an nsec."}
        </p>
      </header>
      <ConnectPanel locale={locale} />
    </div>
  );
}
