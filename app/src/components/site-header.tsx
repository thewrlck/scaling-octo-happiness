import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Menu } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ThemeToggle } from "./theme-toggle";
import { LocaleSwitch } from "./locale-switch";
import { NotificationBell } from "./notification-bell";
import { siteConfig } from "@/config/site";

export function SiteHeader({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const homeHref = locale === "en" ? "/" : "/it/";

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link href={homeHref} aria-label="Sats Agency home">
          <Image
            className="brand-logo"
            src={`${siteConfig.basePath}/brand/logo.svg`}
            alt="Sats Agency"
            width={420}
            height={80}
            priority
          />
        </Link>
        <nav className="nav" aria-label="Main navigation">
          <Link href={`/${locale}/communities/`}>
            {dict.nav.communities}
          </Link>
          <Link href={`${homeHref}#how-it-works`}>
            {dict.nav.howItWorks}
          </Link>
          <Link href={`/${locale}/dashboard/`}>{dict.nav.dashboard}</Link>
        </nav>
        <details className="mobile-nav">
          <summary aria-label={locale === "it" ? "Apri menu" : "Open menu"}>
            <Menu size={20} />
          </summary>
          <nav aria-label="Mobile navigation">
            <Link href={`/${locale}/communities/`}>
              {dict.nav.communities}
            </Link>
            <Link href={`${homeHref}#how-it-works`}>
              {dict.nav.howItWorks}
            </Link>
            <Link href={`/${locale}/dashboard/`}>{dict.nav.dashboard}</Link>
            <Link href={`/${locale}/connect/`}>{dict.nav.connect}</Link>
          </nav>
        </details>
        <div className="header-actions">
          <NotificationBell locale={locale} />
          <LocaleSwitch locale={locale} />
          <ThemeToggle />
          <Link
            className="button button-primary button-small connect-header-button"
            href={`/${locale}/connect/`}
          >
            {dict.nav.connect}
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </header>
  );
}
