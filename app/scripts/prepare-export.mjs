import { rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const deployment = process.env.NEXT_PUBLIC_DEPLOYMENT?.trim() ?? "production";
const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://satsagency.it",
);
const publicSiteUrl = siteUrl.href.replace(/\/+$/, "");
const customDomain = process.env.NEXT_PUBLIC_CUSTOM_DOMAIN?.trim();
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";

if (customDomain) {
  if (customDomain !== siteUrl.hostname) {
    throw new Error("CUSTOM_DOMAIN_MUST_MATCH_PUBLIC_SITE_URL");
  }
  await writeFile(resolve("out/CNAME"), `${customDomain}\n`);
} else {
  await rm(resolve("out/CNAME"), { force: true });
}

const robots =
  deployment === "beta"
    ? `User-agent: *\nDisallow: /\n`
    : [
        "User-agent: *",
        "Allow: /",
        `Disallow: ${basePath}/beta/`,
        "Disallow: /it/dashboard/",
        "Disallow: /en/dashboard/",
        "",
        `Sitemap: ${publicSiteUrl}/sitemap.xml`,
        "",
      ].join("\n");

await writeFile(resolve("out/robots.txt"), robots);
