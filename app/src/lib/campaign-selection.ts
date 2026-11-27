import {
  communityProfileSchema,
  type CommunityProfile,
} from "@/schemas/community";
import { z } from "zod";

const campaignSelectionSchema = z.array(communityProfileSchema).min(1);

export function serializeCampaignSelection(
  profiles: CommunityProfile[],
): string {
  return JSON.stringify(campaignSelectionSchema.parse(profiles));
}

export function parseCampaignSelection(value: string): CommunityProfile[] {
  try {
    const result = campaignSelectionSchema.safeParse(JSON.parse(value));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}
