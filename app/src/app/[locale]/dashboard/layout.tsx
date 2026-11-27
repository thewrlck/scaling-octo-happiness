import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: isLocale(locale)
      ? locale === "it"
        ? "Area riservata"
        : "Private workspace"
      : "Dashboard",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default function DashboardLayout({
  children,
}: LayoutProps<"/[locale]/dashboard">) {
  return children;
}
