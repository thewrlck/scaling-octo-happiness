import { z } from "zod";

const pubkeySchema = z.string().regex(/^[a-f0-9]{64}$/);

export const campaignDraftSchema = z
  .object({
    version: z.literal(1),
    company: z.string().max(120),
    contact: z.string().max(240),
    title: z.string().max(160),
    objective: z.string().max(4000),
    budget: z.number().nonnegative(),
    fiatAmount: z.number().nonnegative().optional(),
    allocationMode: z.enum(["agency", "custom"]),
    allocations: z.record(pubkeySchema, z.number().min(0).max(100)),
    channelSelections: z.record(
      pubkeySchema,
      z.array(z.string().min(1).max(64)),
    ),
  })
  .strict();

export type CampaignDraft = z.infer<typeof campaignDraftSchema>;

export function parseCampaignDraft(value: string | null): CampaignDraft | null {
  if (!value) return null;
  try {
    const result = campaignDraftSchema.safeParse(JSON.parse(value));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
