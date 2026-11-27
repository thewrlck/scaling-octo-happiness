import { notFound } from "next/navigation";
import { ProfileEditor } from "@/components/profile-editor";
import { isLocale, locales } from "@/i18n/config";
import { CommunityInbox } from "@/components/community-inbox";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function CommunityDashboardPage({
  params,
}: PageProps<"/[locale]/dashboard/community">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell editor-shell">
      <header className="page-hero">
        <p className="eyebrow">COMMUNITY PROFILE</p>
        <h1>{locale === "it" ? "Racconta la tua reach." : "Tell your reach."}</h1>
        <p>
          {locale === "it"
            ? "Il profilo è un evento pubblico firmato dalla community. Salviamo la bozza solo su questo dispositivo."
            : "The profile is a public event signed by the community. The draft is only stored on this device."}
        </p>
      </header>
      <CommunityInbox locale={locale} />
      <ProfileEditor locale={locale} />
    </div>
  );
}
