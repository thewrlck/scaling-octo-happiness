"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

export function LocaleSwitch({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const otherLocale = locale === "it" ? "en" : "it";
  const isHomepage =
    pathname === "/" ||
    pathname === "/it" ||
    pathname === "/it/" ||
    pathname === "/en" ||
    pathname === "/en/";

  if (isHomepage) {
    const href = otherLocale === "en" ? "/" : "/it/";
    return (
      <Link
        className="button button-secondary button-small"
        href={href}
        aria-label={`Switch to ${otherLocale === "it" ? "Italiano" : "English"}`}
        onClick={() => {
          window.localStorage.setItem("satsagency-locale", otherLocale);
        }}
      >
        {otherLocale.toUpperCase()}
      </Link>
    );
  }
  const parts = pathname.split("/");
  if (parts[1] === locale) parts[1] = otherLocale;
  const href = parts.join("/") || `/${otherLocale}/`;

  return (
    <Link
      className="button button-secondary button-small"
      href={href.endsWith("/") ? href : `${href}/`}
      aria-label={`Switch to ${otherLocale === "it" ? "Italiano" : "English"}`}
      onClick={() => {
        window.localStorage.setItem("satsagency-locale", otherLocale);
      }}
    >
      {otherLocale.toUpperCase()}
    </Link>
  );
}
