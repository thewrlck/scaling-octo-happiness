import { z } from "zod";
import {
  communityProfileIdentifier,
  communitySchema,
} from "./protocol-config.mjs";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://satsagency.it"
).replace(/\/+$/, "");

const hex64 = z.string().regex(/^[a-f0-9]{64}$/);
const httpUrl = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "https:" || protocol === "http:";
});
const mediaSchema = z
  .object({
    url: httpUrl,
    sha256: hex64.optional(),
    alt: z.string().max(180).optional(),
  })
  .strict();
const channelSchema = z
  .object({
    id: z.string().min(1).max(64),
    type: z.enum([
      "nostr",
      "youtube",
      "podcast",
      "newsletter",
      "telegram",
      "meetup",
      "event",
      "website",
      "other",
    ]),
    mode: z.enum(["online", "offline", "hybrid"]),
    name: z.string().min(2).max(80),
    url: httpUrl.optional(),
    reach: z.number().int().nonnegative(),
    unit: z.string().min(2).max(40),
    frequency: z.string().max(80).optional(),
    geography: z.string().max(120).optional(),
    updatedAt: z.number().int().positive(),
    proofUrl: httpUrl.optional(),
  })
  .strict();
const profileSchema = z
  .object({
    schema: z.literal(communitySchema),
    version: z.literal(1),
    pubkey: hex64,
    name: z.string().min(2).max(80),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    summary: z.string().min(20).max(180),
    description: z.string().min(40).max(4000),
    logo: mediaSchema.optional(),
    cover: mediaSchema.optional(),
    website: httpUrl.optional(),
    publicContact: z.string().max(160).optional(),
    languages: z.array(z.string().min(2).max(8)).min(1),
    location: z
      .object({
        city: z.string().max(80).optional(),
        country: z.string().length(2),
      })
      .strict()
      .optional(),
    categories: z.array(z.string().min(2).max(40)).min(1),
    channels: z.array(channelSchema).min(1),
  })
  .strict();

function supersedes(candidate, current) {
  return (
    !current ||
    candidate.created_at > current.created_at ||
    (candidate.created_at === current.created_at && candidate.id < current.id)
  );
}

function labelTarget(event) {
  if (
    !event.tags.some(
      ([name, value]) =>
        name === "L" && value === communitySchema,
    )
  ) {
    return null;
  }
  const status = event.tags.find(
    ([name, , namespace]) =>
      name === "l" && namespace === communitySchema,
  )?.[1];
  const eventId = event.tags.find(([name]) => name === "e")?.[1];
  const pubkey = event.tags.find(([name]) => name === "p")?.[1];
  return (status === "verified" || status === "suspended") &&
    hex64.safeParse(eventId).success &&
    hex64.safeParse(pubkey).success
    ? { eventId, pubkey, status }
    : null;
}

export function latestLabelStates(labelEvents) {
  const labels = new Map();
  for (const event of labelEvents) {
    const target = labelTarget(event);
    if (!target) continue;
    const current = labels.get(target.eventId);
    if (supersedes(event, current?.event)) {
      labels.set(target.eventId, { ...target, event });
    }
  }
  return labels;
}

export function buildPublicSnapshot(profileEvents, labelEvents) {
  const labels = latestLabelStates(labelEvents);
  const latestProfiles = new Map();
  for (const event of profileEvents) {
    if (
      !event.tags.some(
        ([name, value]) =>
          name === "d" && value === communityProfileIdentifier,
      )
    ) {
      continue;
    }
    const current = latestProfiles.get(event.pubkey);
    if (supersedes(event, current)) latestProfiles.set(event.pubkey, event);
  }

  return [...latestProfiles.values()]
    .flatMap((event) => {
      try {
        const content = JSON.parse(event.content);
        if (
          typeof content !== "object" ||
          content === null ||
          ("pubkey" in content && content.pubkey !== event.pubkey)
        ) {
          return [];
        }
        const result = profileSchema.safeParse({
          ...content,
          pubkey: event.pubkey,
        });
        if (!result.success) return [];
        const label = labels.get(event.id);
        return [
          {
            ...result.data,
            eventId: event.id,
            verified:
              label?.status === "verified" &&
              label.pubkey === event.pubkey,
          },
        ];
      } catch {
        return [];
      }
    })
    .sort(
      (left, right) =>
        left.slug.localeCompare(right.slug) ||
        left.pubkey.localeCompare(right.pubkey),
    );
}

export function mergePublicSnapshots(current, fresh, labelEvents) {
  const labels = latestLabelStates(labelEvents);
  const currentByPubkey = new Map(
    current
      .filter(
        (profile) =>
          profile?.schema === undefined || profile.schema === communitySchema,
      )
      .map((profile) => [profile.pubkey, profile]),
  );
  const merged = new Map(currentByPubkey);

  for (const profile of fresh) {
    const cached = currentByPubkey.get(profile.pubkey);
    const label = labels.get(profile.eventId);
    merged.set(profile.pubkey, {
      ...profile,
      verified: label
        ? label.status === "verified" && label.pubkey === profile.pubkey
        : cached?.eventId === profile.eventId
          ? cached.verified === true
          : false,
    });
  }

  for (const [pubkey, profile] of merged) {
    const label = labels.get(profile.eventId);
    if (!label) continue;
    merged.set(pubkey, {
      ...profile,
      verified:
        label.status === "verified" && label.pubkey === profile.pubkey,
    });
  }

  return [...merged.values()].sort(
    (left, right) =>
      left.slug.localeCompare(right.slug) ||
      left.pubkey.localeCompare(right.pubkey),
  );
}

export function buildSitemap(snapshot) {
  const staticPaths = [
    "",
    "communities/",
    "connect/",
    "privacy/",
  ];
  const urls = ["it", "en"].flatMap((locale) => [
    ...staticPaths.map((path) => `${siteUrl}/${locale}/${path}`),
    ...snapshot.flatMap((profile) =>
      profile.verified === true &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.slug) &&
      /^[a-f0-9]{64}$/.test(profile.pubkey)
        ? [
            `${siteUrl}/${locale}/community/${profile.slug}-${profile.pubkey.slice(0, 8)}/`,
          ]
        : [],
    ),
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `  <url><loc>${url}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
}
