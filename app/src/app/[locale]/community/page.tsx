import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerifiedCommunityProfile } from "@/components/verified-community-profile";
import { isLocale, locales } from "@/i18n/config";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: true,
  },
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LiveCommunityProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell live-profile-shell">
      <VerifiedCommunityProfile locale={locale} />
    </div>
  );
}
