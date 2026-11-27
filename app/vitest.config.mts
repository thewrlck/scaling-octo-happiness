import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { testAgencyNpub } from "./tests/fixtures/agency.mjs";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    env: {
      NEXT_PUBLIC_AGENCY_NPUB: testAgencyNpub,
    },
    environment: "jsdom",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "scripts/**/*.test.mjs",
    ],
  },
});
