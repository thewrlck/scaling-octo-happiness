import type { Metadata } from "next";
import Script from "next/script";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SignerProvider } from "@/nostr/signer-context";
import { ChatProvider } from "@/components/chat-context";
import { MessagingDock } from "@/components/messaging-dock";
import { absoluteSiteUrl, siteConfig } from "@/config/site";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: {
    default: "Sats Agency",
    template: "%s · Sats Agency",
  },
  description:
    "Bitcoin-only communities and sponsors, connected through Nostr.",
  robots:
    siteConfig.deploymentEnvironment === "beta"
      ? { index: false, follow: false }
      : undefined,
  alternates: {
    canonical: absoluteSiteUrl(),
    languages: {
      en: absoluteSiteUrl(),
      it: absoluteSiteUrl("/it/"),
    },
  },
  openGraph: {
    type: "website",
    siteName: "Sats Agency",
    title: "Sats Agency",
    description:
      "Bitcoin-only communities and sponsors, connected through Nostr.",
    url: absoluteSiteUrl(),
  },
  twitter: {
    card: "summary",
    title: "Sats Agency",
    description:
      "Bitcoin-only communities and sponsors, connected through Nostr.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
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
                  ? "LOCAL SANDBOX · isolated events and media"
                  : "PUBLIC BETA · test data only"}
              </div>
            )}
            <SiteHeader locale="en" />
            <main>{children}</main>
            <SiteFooter locale="en" />
            <MessagingDock locale="en" />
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
