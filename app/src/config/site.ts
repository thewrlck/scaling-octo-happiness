import { nip19 } from "nostr-tools";
import {
  deploymentEnvironment,
  protocolNamespace,
  protocolSchemas,
} from "./protocol";

const hexPubkey = /^[a-f0-9]{64}$/;

function relayList(value: string | undefined, fallback: readonly string[]) {
  const relays = value
    ?.split(",")
    .map((relay) => relay.trim())
    .filter((relay) => {
      try {
        const protocol = new URL(relay).protocol;
        return protocol === "ws:" || protocol === "wss:";
      } catch {
        return false;
      }
    });
  if (value !== undefined && (!relays || relays.length === 0)) {
    throw new Error("INVALID_NOSTR_RELAY_CONFIGURATION");
  }
  return relays && relays.length > 0 ? [...new Set(relays)] : [...fallback];
}

const defaultAgencyNpub =
  "npub100c3wkfrgvn3j0dzm2v6dmcu8w4en7d23gzyq4llnmz4fesy0z7qrhh55l";
const agencyNpub =
  process.env.NEXT_PUBLIC_AGENCY_NPUB?.trim() || defaultAgencyNpub;

if (
  deploymentEnvironment === "beta" &&
  !process.env.NEXT_PUBLIC_AGENCY_NPUB?.trim()
) {
  throw new Error("BETA_AGENCY_NPUB_IS_REQUIRED");
}

function decodeAgencyNpub(value: string) {
  try {
    const decoded = nip19.decode(value);
    if (
      decoded.type !== "npub" ||
      typeof decoded.data !== "string" ||
      !hexPubkey.test(decoded.data)
    ) {
      throw new Error("INVALID_AGENCY_NPUB");
    }
    return decoded.data;
  } catch {
    throw new Error("INVALID_AGENCY_NPUB");
  }
}
const agencyPubkey = decodeAgencyNpub(agencyNpub);
const sandbox = process.env.NEXT_PUBLIC_SANDBOX === "1";
const publicRelays = relayList(process.env.NEXT_PUBLIC_NOSTR_RELAYS, [
  "wss://relay.damus.io",
  "wss://nos.lol",
  "wss://relay.primal.net",
]);
const dmFallbackRelays = relayList(process.env.NEXT_PUBLIC_DM_RELAYS, [
  "wss://relay.nostr.band",
]);
const blossomFallback =
  process.env.NEXT_PUBLIC_BLOSSOM_URL ?? "https://blossom.primal.net";
const analyticsDomain =
  process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN?.trim() || undefined;
const siteUrlValue =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://satsagency.it";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";
if (basePath && !/^\/[a-z0-9/_-]+$/.test(basePath)) {
  throw new Error("INVALID_BASE_PATH");
}
let siteUrl: URL;
try {
  siteUrl = new URL(siteUrlValue);
  if (siteUrl.protocol !== "https:" && !sandbox) {
    throw new Error("PUBLIC_SITE_URL_MUST_USE_HTTPS");
  }
} catch {
  throw new Error("INVALID_PUBLIC_SITE_URL");
}

if (
  deploymentEnvironment === "beta" &&
  siteUrl.href.replace(/\/+$/, "") === "https://satsagency.it"
) {
  throw new Error("BETA_SITE_URL_MUST_NOT_BE_PRODUCTION");
}

const sitePath = siteUrl.pathname.replace(/\/+$/, "");
if (sitePath !== basePath) {
  throw new Error("PUBLIC_SITE_URL_AND_BASE_PATH_MUST_MATCH");
}

if (sandbox) {
  const endpoints = [...publicRelays, ...dmFallbackRelays, blossomFallback];
  const localOnly = endpoints.every((endpoint) => {
    const hostname = new URL(endpoint).hostname;
    return (
      hostname === "127.0.0.1" ||
      hostname === "localhost" ||
      hostname === "::1"
    );
  });
  if (!localOnly) throw new Error("SANDBOX_ENDPOINT_MUST_BE_LOOPBACK");
}

export const siteConfig = {
  name: "Sats Agency",
  domain: siteUrl.hostname,
  siteUrl: `${siteUrl.origin}${sitePath}`,
  basePath,
  analyticsDomain,
  agencyNpub,
  agencyPubkey,
  communityProfileKind: 38389,
  publicRelays,
  dmFallbackRelays,
  blossomFallback,
  sandbox,
  deploymentEnvironment,
  protocolNamespace,
  protocolSchemas,
};

export function absoluteSiteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.siteUrl}${normalized}`;
}
