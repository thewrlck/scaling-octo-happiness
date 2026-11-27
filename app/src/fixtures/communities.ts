import type { CommunityProfile } from "@/schemas/community";

const now = 1_795_564_800;

export const demoCommunities: CommunityProfile[] = [
  {
    schema: "satsagency.community",
    version: 1,
    pubkey: "79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798",
    name: "BitPolito",
    slug: "bitpolito",
    summary:
      "Studenti, builder e appassionati che portano Bitcoin nelle università italiane.",
    description:
      "Community universitaria dedicata all'educazione Bitcoin, con incontri, workshop tecnici e contenuti online.",
    languages: ["it", "en"],
    location: { city: "Torino", country: "IT" },
    categories: ["Education", "Students", "Meetup"],
    channels: [
      {
        id: "meetup",
        type: "meetup",
        mode: "offline",
        name: "Meetup universitario",
        reach: 90,
        unit: "partecipanti",
        frequency: "Mensile",
        geography: "Torino",
        updatedAt: now,
      },
      {
        id: "nostr",
        type: "nostr",
        mode: "online",
        name: "Nostr",
        reach: 2400,
        unit: "follower",
        updatedAt: now,
      },
    ],
    verified: true,
  },
  {
    schema: "satsagency.community",
    version: 1,
    pubkey: "c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5",
    name: "Bitcoin Valley",
    slug: "bitcoin-valley",
    summary:
      "Una rete territoriale di merchant, professionisti e bitcoiners nel cuore del Trentino.",
    description:
      "Bitcoin Valley crea connessioni locali tra persone e imprese attraverso eventi, formazione e adozione concreta.",
    languages: ["it", "de"],
    location: { city: "Trento", country: "IT" },
    categories: ["Merchants", "Territory", "Events"],
    channels: [
      {
        id: "newsletter",
        type: "newsletter",
        mode: "online",
        name: "Newsletter",
        reach: 3800,
        unit: "iscritti",
        frequency: "Quindicinale",
        updatedAt: now,
      },
      {
        id: "events",
        type: "event",
        mode: "offline",
        name: "Eventi territoriali",
        reach: 260,
        unit: "presenze medie",
        geography: "Trentino-Alto Adige",
        updatedAt: now,
      },
    ],
    verified: true,
  },
  {
    schema: "satsagency.community",
    version: 1,
    pubkey: "f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9",
    name: "Satoshi Spritz",
    slug: "satoshi-spritz",
    summary:
      "Il podcast italiano che racconta Bitcoin attraverso conversazioni accessibili e profonde.",
    description:
      "Un podcast indipendente con ospiti dall'ecosistema Bitcoin italiano e internazionale, distribuito su più piattaforme.",
    languages: ["it"],
    location: { country: "IT" },
    categories: ["Podcast", "Media", "Education"],
    channels: [
      {
        id: "podcast",
        type: "podcast",
        mode: "online",
        name: "Podcast",
        reach: 12400,
        unit: "ascolti/mese",
        frequency: "Settimanale",
        updatedAt: now,
      },
      {
        id: "youtube",
        type: "youtube",
        mode: "online",
        name: "YouTube",
        reach: 8200,
        unit: "iscritti",
        updatedAt: now,
      },
    ],
    verified: true,
  },
];
