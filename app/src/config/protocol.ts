const namespacePattern = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

export type DeploymentEnvironment = "production" | "beta" | "sandbox";

const sandbox = process.env.NEXT_PUBLIC_SANDBOX === "1";
const configuredDeployment = process.env.NEXT_PUBLIC_DEPLOYMENT?.trim();

if (
  configuredDeployment &&
  configuredDeployment !== "production" &&
  configuredDeployment !== "beta"
) {
  throw new Error("INVALID_DEPLOYMENT_ENVIRONMENT");
}

export const deploymentEnvironment: DeploymentEnvironment = sandbox
  ? "sandbox"
  : configuredDeployment === "beta"
    ? "beta"
    : "production";

const defaultNamespace =
  deploymentEnvironment === "beta" ? "satsagency-beta" : "satsagency";

export const protocolNamespace =
  process.env.NEXT_PUBLIC_NOSTR_NAMESPACE?.trim() || defaultNamespace;

if (!namespacePattern.test(protocolNamespace)) {
  throw new Error("INVALID_NOSTR_NAMESPACE");
}

if (
  deploymentEnvironment === "beta" &&
  protocolNamespace === "satsagency"
) {
  throw new Error("BETA_MUST_NOT_USE_PRODUCTION_NOSTR_NAMESPACE");
}

export const protocolSchemas = {
  community: `${protocolNamespace}.community`,
  campaign: `${protocolNamespace}.campaign`,
  proposal: `${protocolNamespace}.proposal`,
  proposalResponse: `${protocolNamespace}.proposal-response`,
  campaignUpdate: `${protocolNamespace}.campaign-update`,
  campaignMessage: `${protocolNamespace}.campaign-message`,
  proposalMessage: `${protocolNamespace}.proposal-message`,
  chatMessage: `${protocolNamespace}.chat-message`,
  chatRead: `${protocolNamespace}.chat-read`,
} as const;

export const protocolSubjects = {
  campaign: `${protocolNamespace}:campaign:v1`,
  proposal: `${protocolNamespace}:proposal:v1`,
  proposalResponse: `${protocolNamespace}:proposal-response:v1`,
  campaignUpdate: `${protocolNamespace}:campaign-update:v1`,
  campaignMessage: `${protocolNamespace}:campaign-message:v1`,
  proposalMessage: `${protocolNamespace}:proposal-message:v1`,
  chatMessage: `${protocolNamespace}:chat-message:v1`,
  chatRead: `${protocolNamespace}:chat-read:v1`,
} as const;

// Keep the existing production coordinate stable. Non-production profiles use
// a different replaceable-event coordinate even when the signer is reused.
export const communityProfileIdentifier =
  protocolNamespace === "satsagency"
    ? "profile"
    : `${protocolNamespace}:profile`;
