import { z } from "zod";
import { protocolSchemas } from "@/config/protocol";

const httpUrlSchema = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "https:" || protocol === "http:";
}, "Only HTTP(S) URLs are allowed");

export const mediaReferenceSchema = z.object({
  url: httpUrlSchema,
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  alt: z.string().max(180).optional(),
}).strict();

export const communityChannelSchema = z.object({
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
  url: httpUrlSchema.optional(),
  reach: z.number().int().nonnegative(),
  unit: z.string().min(2).max(40),
  frequency: z.string().max(80).optional(),
  geography: z.string().max(120).optional(),
  updatedAt: z.number().int().positive(),
  proofUrl: httpUrlSchema.optional(),
}).strict();

export const communityProfileSchema = z.object({
  schema: z.literal(protocolSchemas.community),
  version: z.literal(1),
  pubkey: z.string().regex(/^[a-f0-9]{64}$/),
  name: z.string().min(2).max(80),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().min(20).max(180),
  description: z.string().min(40).max(4000),
  logo: mediaReferenceSchema.optional(),
  cover: mediaReferenceSchema.optional(),
  website: httpUrlSchema.optional(),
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
  channels: z.array(communityChannelSchema).min(1),
  verified: z.boolean().default(false),
}).strict();

export const communityProfileContentSchema = communityProfileSchema.omit({
  verified: true,
});

export type CommunityProfile = z.infer<typeof communityProfileSchema>;
export type CommunityChannel = z.infer<typeof communityChannelSchema>;
