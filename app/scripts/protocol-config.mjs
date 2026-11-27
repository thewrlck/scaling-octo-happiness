const namespacePattern = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const deployment = process.env.NEXT_PUBLIC_DEPLOYMENT?.trim() ?? "production";

if (deployment !== "production" && deployment !== "beta") {
  throw new Error("INVALID_DEPLOYMENT_ENVIRONMENT");
}

export const protocolNamespace =
  process.env.NEXT_PUBLIC_NOSTR_NAMESPACE?.trim() ||
  (deployment === "beta" ? "satsagency-beta" : "satsagency");

if (!namespacePattern.test(protocolNamespace)) {
  throw new Error("INVALID_NOSTR_NAMESPACE");
}

if (deployment === "beta" && protocolNamespace === "satsagency") {
  throw new Error("BETA_MUST_NOT_USE_PRODUCTION_NOSTR_NAMESPACE");
}

export const communitySchema = `${protocolNamespace}.community`;
export const communityProfileIdentifier =
  protocolNamespace === "satsagency"
    ? "profile"
    : `${protocolNamespace}:profile`;
