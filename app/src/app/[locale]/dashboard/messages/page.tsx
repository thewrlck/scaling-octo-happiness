import { notFound } from "next/navigation";
import { Messenger } from "@/components/messenger";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function MessagesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="shell messenger-shell">
      <Messenger locale={locale} />
    </div>
  );
}
