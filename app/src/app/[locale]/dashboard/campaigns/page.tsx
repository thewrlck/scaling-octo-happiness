import { notFound } from "next/navigation";
import { SponsorCampaigns } from "@/components/sponsor-campaigns";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function CampaignsPage({
  params,
}: PageProps<"/[locale]/dashboard/campaigns">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell editor-shell">
      <header className="page-hero">
        <p className="eyebrow">SPONSOR WORKSPACE</p>
        <h1>{locale === "it" ? "Le tue campagne." : "Your campaigns."}</h1>
        <p>
          {locale === "it"
            ? "Stato, aggiornamenti e conversazioni cifrate con Sats Agency."
            : "Status, updates and encrypted conversations with Sats Agency."}
        </p>
      </header>
      <SponsorCampaigns locale={locale} />
    </div>
  );
}
