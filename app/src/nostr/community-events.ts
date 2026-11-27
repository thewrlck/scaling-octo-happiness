import type { EventTemplate } from "nostr-tools";
import { siteConfig } from "@/config/site";
import { communityProfileIdentifier } from "@/config/protocol";
import type { CommunityProfile } from "@/schemas/community";

export function createCommunityProfileEvent(
  profile: Omit<CommunityProfile, "verified">,
): EventTemplate {
  const tags: string[][] = [
    ["d", communityProfileIdentifier],
    ["name", profile.name],
    ...profile.categories.map((category) => ["t", category.toLowerCase()]),
    ...profile.languages.map((language) => ["l", language]),
  ];

  if (profile.location?.country) {
    tags.push(["location", profile.location.country]);
  }

  return {
    kind: siteConfig.communityProfileKind,
    created_at: Math.floor(Date.now() / 1000),
    tags,
    content: JSON.stringify({
      ...profile,
      verified: undefined,
    }),
  };
}
