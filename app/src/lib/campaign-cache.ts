import {
  campaignPayloadSchema,
  type CampaignPayload,
} from "@/schemas/campaign";
import { protocolNamespace } from "@/config/protocol";

export const CAMPAIGN_CACHE_KEY = `${protocolNamespace}-campaigns`;

export function parseCampaignCache(value: string | null): CampaignPayload[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const result = campaignPayloadSchema.safeParse(item);
      return result.success ? [result.data] : [];
    });
  } catch {
    return [];
  }
}

export function readCampaignCache() {
  return parseCampaignCache(window.localStorage.getItem(CAMPAIGN_CACHE_KEY));
}

export function appendCampaignCache(campaign: CampaignPayload) {
  const current = readCampaignCache().filter((item) => item.id !== campaign.id);
  window.localStorage.setItem(
    CAMPAIGN_CACHE_KEY,
    JSON.stringify([...current, campaign]),
  );
}
