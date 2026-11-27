import { notFound } from "next/navigation";
import { CampaignBuilder } from "@/components/campaign-builder";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function NewCampaignPage({
  params,
}: PageProps<"/[locale]/dashboard/campaigns/new">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell editor-shell">
      <header className="page-hero">
        <p className="eyebrow">CAMPAIGN BUILDER</p>
        <h1>
          {locale === "it"
            ? "Costruisci una collaborazione."
            : "Build a collaboration."}
        </h1>
        <p>
          {locale === "it"
            ? "Definisci il brief, seleziona i canali e invia una proposta privata a Sats Agency."
            : "Define the brief, select channels and send a private proposal to Sats Agency."}
        </p>
      </header>
      <CampaignBuilder locale={locale} />
    </div>
  );
}
