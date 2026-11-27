import type { Metadata } from "next";
import { absoluteSiteUrl } from "@/config/site";
import { notFound } from "next/navigation";
import { CommunityBoard } from "@/components/community-board";
import { isLocale, locales } from "@/i18n/config";
import profiles from "@/generated/public-profiles.json";
import { communityProfileSchema } from "@/schemas/community";
import type { ProfileCandidate } from "@/nostr/public-profiles";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/communities">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "it" ? "Community verificate" : "Verified communities",
    description:
      locale === "it"
        ? "Scopri community Bitcoin-only verificate, i loro canali e la reach dichiarata."
        : "Discover verified Bitcoin-only communities, their channels and declared reach.",
    alternates: {
      canonical: absoluteSiteUrl(`/${locale}/communities/`),
      languages: {
        it: absoluteSiteUrl("/it/communities/"),
        en: absoluteSiteUrl("/en/communities/"),
      },
    },
  };
}

export default async function CommunitiesPage({
  params,
}: PageProps<"/[locale]/communities">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const generatedProfiles = profiles as unknown[];
  const initialProfiles: Array<
    ReturnType<typeof communityProfileSchema.parse> &
      Partial<Pick<ProfileCandidate, "eventId">>
  > = generatedProfiles.flatMap((profile) => {
    const content =
      typeof profile === "object" && profile !== null
        ? Object.fromEntries(
            Object.entries(profile).filter(([key]) => key !== "eventId"),
          )
        : profile;
    const result = communityProfileSchema.safeParse(content);
    const eventId =
      typeof profile === "object" &&
      profile !== null &&
      "eventId" in profile &&
      typeof profile.eventId === "string"
        ? profile.eventId
        : undefined;
    return result.success && result.data.verified
      ? [
          {
            ...result.data,
            eventId,
          },
        ]
      : [];
  });

  return (
    <div className="shell">
      <header className="page-hero">
        <p className="eyebrow">DISCOVERY</p>
        <h1>{locale === "it" ? "Community verificate" : "Verified communities"}</h1>
        <p>
          {locale === "it"
            ? "Esplora canali, territori e reach. I numeri sono dichiarati dalle community; il badge conferma identità e requisiti Bitcoin-only."
            : "Explore channels, locations and reach. Numbers are declared by communities; the badge confirms identity and Bitcoin-only requirements."}
        </p>
      </header>
      <CommunityBoard locale={locale} initialProfiles={initialProfiles} />
    </div>
  );
}
