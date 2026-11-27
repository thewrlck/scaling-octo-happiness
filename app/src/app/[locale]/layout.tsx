import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isLocale, locales } from "@/i18n/config";
import { SignerProvider } from "@/nostr/signer-context";
import { siteConfig } from "@/config/site";
import { ChatProvider } from "@/components/chat-context";
import { MessagingDock } from "@/components/messaging-dock";
import "../globals.css";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const description =
    locale === "it"
      ? "Community Bitcoin-only e sponsor, connessi attraverso Nostr."
      : "Bitcoin-only communities and sponsors, connected through Nostr.";

  return {
    metadataBase: new URL(siteConfig.siteUrl),
    title: {
      default: "Sats Agency",
      template: "%s · Sats Agency",
    },
    description,
    robots:
      siteConfig.deploymentEnvironment === "beta"
        ? { index: false, follow: false }
        : undefined,
    openGraph: {
      type: "website",
      siteName: "Sats Agency",
      title: "Sats Agency",
      description,
      url: `${siteConfig.siteUrl}/${locale}/`,
      locale: locale === "it" ? "it_IT" : "en_US",
    },
    twitter: {
      card: "summary",
      title: "Sats Agency",
      description,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>
        <SignerProvider>
          <ChatProvider>
            {siteConfig.deploymentEnvironment !== "production" && (
              <div
                className={
                  siteConfig.sandbox ? "sandbox-banner" : "beta-banner"
                }
                role="status"
              >
                {siteConfig.sandbox
                  ? locale === "it"
                    ? "SANDBOX LOCALE · eventi e media isolati"
                    : "LOCAL SANDBOX · isolated events and media"
                  : locale === "it"
                    ? "BETA PUBBLICA · solo dati di test"
                    : "PUBLIC BETA · test data only"}
              </div>
            )}
            <SiteHeader locale={locale} />
            <main>{children}</main>
            <SiteFooter locale={locale} />
            <MessagingDock locale={locale} />
          </ChatProvider>
        </SignerProvider>
        {process.env.NODE_ENV === "production" &&
          siteConfig.deploymentEnvironment === "production" &&
          siteConfig.analyticsDomain && (
          <Script
            defer
            data-domain={siteConfig.analyticsDomain}
            src="https://plausible.io/js/script.js"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
