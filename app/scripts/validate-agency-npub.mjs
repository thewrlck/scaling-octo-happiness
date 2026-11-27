import { nip19 } from "nostr-tools";

const value = process.env.NEXT_PUBLIC_AGENCY_NPUB?.trim();
const deployment = process.env.NEXT_PUBLIC_DEPLOYMENT?.trim() ?? "production";
if (!value) {
  throw new Error(
    `NEXT_PUBLIC_AGENCY_NPUB is required for a ${deployment} deployment.`,
  );
}

try {
  const decoded = nip19.decode(value);
  if (decoded.type !== "npub" || typeof decoded.data !== "string") {
    throw new Error("Expected npub");
  }
} catch {
  throw new Error("NEXT_PUBLIC_AGENCY_NPUB must be a valid npub.");
}

if (deployment === "beta") {
  const productionValue = process.env.PRODUCTION_AGENCY_NPUB?.trim();
  if (productionValue && value === productionValue) {
    console.warn(
      "Beta is using the production Agency npub. Protocol namespaces remain isolated, but both environments share signing authority.",
    );
  }
}

console.log(`${deployment} Agency npub validated.`);
