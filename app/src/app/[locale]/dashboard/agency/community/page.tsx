import { notFound } from "next/navigation";
import { AgencyCommunityReview } from "@/components/agency-community-review";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function AgencyCommunityReviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell agency-review-shell">
      <AgencyCommunityReview locale={locale} />
    </div>
  );
}
