import Link from "next/link";
import { Building2, Megaphone, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function DashboardPage({
  params,
}: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const cards = [
    {
      icon: Building2,
      title: locale === "it" ? "Profilo community" : "Community profile",
      body:
        locale === "it"
          ? "Crea e pubblica canali, metriche e informazioni pubbliche."
          : "Create and publish channels, metrics and public information.",
      href: `/${locale}/dashboard/community/`,
    },
    {
      icon: Megaphone,
      title: locale === "it" ? "Campagne sponsor" : "Sponsor campaigns",
      body:
        locale === "it"
          ? "Costruisci una proposta o consulta le campagne inviate."
          : "Build a proposal or review submitted campaigns.",
      href: `/${locale}/dashboard/campaigns/`,
    },
    {
      icon: ShieldCheck,
      title: "Sats Agency",
      body:
        locale === "it"
          ? "Revisioni, verifiche e negoziazioni riservate all’identità Agency."
          : "Reviews, verifications and negotiations reserved for Agency.",
      href: `/${locale}/dashboard/agency/`,
    },
  ];

  return (
    <div className="shell">
      <header className="page-hero">
        <p className="eyebrow">WORKSPACE</p>
        <h1>Dashboard</h1>
        <p>
          {locale === "it"
            ? "La stessa identità Nostr può agire come community o sponsor. Ogni azione rimane firmata."
            : "The same Nostr identity can act as a community or sponsor. Every action remains signed."}
        </p>
      </header>
      <div className="dashboard-grid">
        {cards.map(({ icon: Icon, ...card }) => (
          <Link className="dashboard-card" href={card.href} key={card.title}>
            <Icon />
            <h2>{card.title}</h2>
            <p>{card.body}</p>
            <strong>{locale === "it" ? "Apri →" : "Open →"}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}
