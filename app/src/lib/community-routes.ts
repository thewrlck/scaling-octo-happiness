import type { CommunityProfile } from "@/schemas/community";

export function communityRouteId(
  profile: Pick<CommunityProfile, "slug" | "pubkey">,
) {
  return `${profile.slug}-${profile.pubkey.slice(0, 8)}`;
}
