import { z } from "zod";
import { protocolSchemas } from "@/config/protocol";

const hex64Schema = z.string().regex(/^[a-f0-9]{64}$/);
const timestampSchema = z.number().int().nonnegative();

export const campaignStatusSchema = z.enum([
  "submitted",
  "under_review",
  "negotiating",
  "approved",
  "rejected",
  "completed",
]);

export const communityCampaignStatusSchema = z.enum([
  "pending",
  "contacted",
  "negotiating",
  "accepted",
  "declined",
  "completed",
]);

const budgetSchema = z
  .object({
    sats: z.number().int().positive(),
    fiatAmount: z.number().nonnegative().optional(),
    fiatCurrency: z.string().min(3).max(8).optional(),
    rateProvider: z.string().min(1).max(80).optional(),
    rateTimestamp: timestampSchema.optional(),
  })
  .strict();

const campaignCommunitySchema = z
  .object({
    pubkey: hex64Schema,
    name: z.string().min(1).max(200),
    allocation: z.number().min(0).max(100).optional(),
    channels: z.array(z.string().min(1).max(100)).max(50),
    status: communityCampaignStatusSchema,
  })
  .strict();

export const campaignPayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.campaign),
    version: z.literal(1),
    id: z.string().min(1).max(200),
    createdAt: timestampSchema,
    sponsor: z
      .object({
        company: z.string().min(1).max(200),
        contact: z.string().min(1).max(500),
      })
      .strict(),
    title: z.string().min(1).max(300),
    objective: z.string().min(1).max(20_000),
    budget: budgetSchema,
    allocationMode: z.enum(["agency", "custom"]),
    communities: z.array(campaignCommunitySchema).min(1).max(100),
    status: campaignStatusSchema,
  })
  .strict();

export const proposalPayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.proposal),
    version: z.literal(1),
    campaignId: z.string().min(1).max(200),
    title: z.string().min(1).max(300),
    objective: z.string().min(1).max(20_000),
    budget: budgetSchema,
    community: campaignCommunitySchema
      .omit({ status: true })
      .strict(),
    sponsor: z
      .object({
        disclosed: z.boolean(),
        company: z.string().min(1).max(200).optional(),
      })
      .strict(),
    status: z.literal("contacted"),
  })
  .strict();

export const proposalResponsePayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.proposalResponse),
    version: z.literal(1),
    campaignId: z.string().min(1).max(200),
    proposalWrapId: hex64Schema,
    status: z.enum(["accepted", "declined"]),
  })
  .strict();

export const campaignUpdatePayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.campaignUpdate),
    version: z.literal(1),
    campaignId: z.string().min(1).max(200),
    status: campaignStatusSchema,
    note: z.string().max(10_000).optional(),
    communityStatuses: z
      .record(hex64Schema, communityCampaignStatusSchema)
      .optional(),
  })
  .strict();

export const campaignMessagePayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.campaignMessage),
    version: z.literal(1),
    campaignId: z.string().min(1).max(200),
    text: z.string().min(1).max(4_000),
    sentAt: timestampSchema,
  })
  .strict();

export const proposalMessagePayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.proposalMessage),
    version: z.literal(1),
    campaignId: z.string().min(1).max(200),
    communityPubkey: hex64Schema,
    text: z.string().min(1).max(4_000),
    sentAt: timestampSchema,
  })
  .strict();

export const agencyInboxPayloadSchema = z.discriminatedUnion("schema", [
  campaignPayloadSchema,
  campaignMessagePayloadSchema,
  proposalMessagePayloadSchema,
  proposalResponsePayloadSchema,
]);

export const sponsorInboxPayloadSchema = z.discriminatedUnion("schema", [
  campaignUpdatePayloadSchema,
  campaignMessagePayloadSchema,
]);

export const communityInboxPayloadSchema = z.discriminatedUnion("schema", [
  proposalPayloadSchema,
  proposalMessagePayloadSchema,
]);

export type CampaignStatus = z.infer<typeof campaignStatusSchema>;
export type CommunityCampaignStatus = z.infer<
  typeof communityCampaignStatusSchema
>;
export type CampaignPayload = z.infer<typeof campaignPayloadSchema>;
export type ProposalPayload = z.infer<typeof proposalPayloadSchema>;
export type ProposalResponsePayload = z.infer<
  typeof proposalResponsePayloadSchema
>;
export type CampaignUpdatePayload = z.infer<
  typeof campaignUpdatePayloadSchema
>;
export type CampaignMessagePayload = z.infer<
  typeof campaignMessagePayloadSchema
>;
export type ProposalMessagePayload = z.infer<
  typeof proposalMessagePayloadSchema
>;
