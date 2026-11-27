import { nip19 } from "nostr-tools";

const input = process.argv.slice(2).find((value) => value !== "--")?.trim();
if (!input) {
  console.error("Usage: pnpm sandbox:identity -- <npub>");
  process.exitCode = 1;
} else {
  try {
    const decoded = nip19.decode(input);
    if (decoded.type !== "npub" || typeof decoded.data !== "string") {
      throw new Error("Expected npub");
    }
    console.log(`SANDBOX_AGENCY_NPUB=${nip19.npubEncode(decoded.data)}`);
  } catch {
    console.error("Invalid npub.");
    process.exitCode = 1;
  }
}
