import { z } from "zod";
import { protocolNamespace } from "@/config/protocol";

const eventIdSchema = z.string().regex(/^[a-f0-9]{64}$/);
const responseCacheSchema = z.record(
  eventIdSchema,
  z.enum(["accepted", "declined"]),
);
const forwardedCacheSchema = z.array(z.string().min(66).max(300)).max(500);

const RESPONSE_KEY = `${protocolNamespace}-community-responses`;
const FORWARDED_KEY = `${protocolNamespace}-agency-forwarded`;

function readValue<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const result = schema.safeParse(
      JSON.parse(window.localStorage.getItem(key) ?? "null"),
    );
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

export function readCommunityResponses() {
  return readValue(RESPONSE_KEY, responseCacheSchema, {});
}

export function saveCommunityResponse(
  wrapId: string,
  status: "accepted" | "declined",
) {
  const next = { ...readCommunityResponses(), [wrapId]: status };
  window.localStorage.setItem(
    RESPONSE_KEY,
    JSON.stringify(responseCacheSchema.parse(next)),
  );
  return next;
}

export function readForwardedProposals() {
  return readValue(FORWARDED_KEY, forwardedCacheSchema, []);
}

export function saveForwardedProposal(key: string) {
  const next = [...new Set([...readForwardedProposals(), key])].slice(-500);
  window.localStorage.setItem(
    FORWARDED_KEY,
    JSON.stringify(forwardedCacheSchema.parse(next)),
  );
  return next;
}
