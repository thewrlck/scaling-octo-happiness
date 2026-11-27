import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isLocale, locales } from "@/i18n/config";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { notFound } from "next/navigation";
import { absoluteSiteUrl } from "@/config/site";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return {
    title:
      locale === "it"
        ? "Community Bitcoin e sponsor"
        : "Bitcoin communities and sponsors",
    alternates: {
      canonical:
        locale === "en" ? absoluteSiteUrl() : absoluteSiteUrl("/it/"),
      languages: {
        it: absoluteSiteUrl("/it/"),
        en: absoluteSiteUrl(),
      },
    },
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <HomeContent locale={locale} />;
}

export function HomeContent({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <>
      <section className="hero">
        <div className="shell hero-grid">
          <div>
            <p className="eyebrow">{dict.home.eyebrow}</p>
            <h1>
              {locale === "it" ? (
                <>
                  Il valore delle community Bitcoin, <em>visibile.</em>
                </>
              ) : (
                <>
                  The value of Bitcoin communities, <em>visible.</em>
                </>
              )}
            </h1>
            <p className="hero-intro">{dict.home.intro}</p>
            <div className="hero-actions">
              <Link
                className="button button-primary"
                href={`/${locale}/communities/`}
              >
                {dict.home.primary}
                <ArrowRight size={17} />
              </Link>
              <Link
                className="button button-secondary"
                href={`/${locale}/dashboard/community/`}
              >
                {dict.home.secondary}
              </Link>
            </div>
            <p className="proof-line">{dict.home.proof}</p>
          </div>
          <div className="orbit-visual" aria-hidden="true">
            <div className="orbit" />
            <div className="orbit" />
            <div className="orbit" />
            <div className="orbit" />
            <div className="orbit" />
            <div className="orbit-card orbit-card-a">
              12.4k reach
              <span>Podcast · Weekly</span>
            </div>
            <div className="orbit-card orbit-card-b">
              80 participants
              <span>Meetup · Milano</span>
            </div>
          </div>
        </div>
      </section>

      <section className="feature-section" id="how-it-works">
        <div className="shell feature-grid">
          <article className="feature-card">
            <span className="feature-index">01 / COMMUNITY</span>
            <h2>{dict.home.communitiesTitle}</h2>
            <p>{dict.home.communitiesBody}</p>
          </article>
          <article className="feature-card">
            <span className="feature-index">02 / SPONSOR</span>
            <h2>{dict.home.campaignTitle}</h2>
            <p>{dict.home.campaignBody}</p>
          </article>
        </div>
      </section>
    </>
  );
}
