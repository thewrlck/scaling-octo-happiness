import { notFound } from "next/navigation";
import { AgencyDashboard } from "@/components/agency-dashboard";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function AgencyPage({
  params,
}: PageProps<"/[locale]/dashboard/agency">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div className="shell editor-shell">
      <header className="page-hero">
        <p className="eyebrow">SATS AGENCY</p>
        <h1>{locale === "it" ? "Verifica e mediazione." : "Review and mediation."}</h1>
      </header>
      <AgencyDashboard locale={locale} />
    </div>
  );
}
