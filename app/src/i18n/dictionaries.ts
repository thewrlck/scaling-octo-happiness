import type { Locale } from "./config";

const dictionaries = {
  it: {
    nav: {
      communities: "Community",
      howItWorks: "Come funziona",
      dashboard: "Dashboard",
      connect: "Collega Nostr",
    },
    home: {
      eyebrow: "Sponsorship, costruite su Nostr",
      title: "Il valore delle community Bitcoin, finalmente visibile.",
      intro:
        "Sats Agency connette sponsor e community Bitcoin-only con profili verificabili, reach trasparente e accordi mediati.",
      primary: "Esplora le community",
      secondary: "Crea il tuo profilo",
      proof: "Identità firmate · Dati pubblici · Proposte cifrate",
      communitiesTitle: "Community reali, non audience astratte.",
      communitiesBody:
        "Scopri canali online e offline, territori, lingue e reach dichiarata per ogni touchpoint.",
      campaignTitle: "Una campagna, le community giuste.",
      campaignBody:
        "Seleziona community e canali, definisci il budget e lascia che Sats Agency coordini la trattativa.",
    },
    footer: {
      claim: "Communities × brands × Bitcoin",
      privacy: "Privacy",
    },
  },
  en: {
    nav: {
      communities: "Communities",
      howItWorks: "How it works",
      dashboard: "Dashboard",
      connect: "Connect Nostr",
    },
    home: {
      eyebrow: "Sponsorships, built on Nostr",
      title: "The value of Bitcoin communities, made visible.",
      intro:
        "Sats Agency connects sponsors and Bitcoin-only communities through verifiable profiles, transparent reach and mediated agreements.",
      primary: "Explore communities",
      secondary: "Create your profile",
      proof: "Signed identities · Public data · Encrypted proposals",
      communitiesTitle: "Real communities, not abstract audiences.",
      communitiesBody:
        "Discover online and offline channels, locations, languages and declared reach for every touchpoint.",
      campaignTitle: "One campaign, the right communities.",
      campaignBody:
        "Select communities and channels, define a budget and let Sats Agency coordinate the agreement.",
    },
    footer: {
      claim: "Communities × brands × Bitcoin",
      privacy: "Privacy",
    },
  },
} as const;

export function getDictionary(locale: Locale) {
  return dictionaries[locale];
}
