import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const out = resolve("out");
const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://satsagency.it",
);
const publicSiteUrl = siteUrl.href.replace(/\/+$/, "");
const customDomain = process.env.NEXT_PUBLIC_CUSTOM_DOMAIN?.trim();

async function requireFile(path) {
  await access(resolve(out, path));
}

async function readOutput(path) {
  return readFile(resolve(out, path), "utf8");
}

function assert(condition, message) {
  if (!condition) throw new Error(`EXPORT_VALIDATION_FAILED: ${message}`);
}

await Promise.all([
  requireFile(".nojekyll"),
  requireFile("robots.txt"),
  requireFile("sitemap.xml"),
  requireFile("sw.js"),
  requireFile("it/index.html"),
  requireFile("en/index.html"),
]);

const [cname, sitemap, italian, english, italianDashboard, englishDashboard] =
  await Promise.all([
    readOutput("CNAME").catch(() => null),
    readOutput("sitemap.xml"),
    readOutput("it/index.html"),
    readOutput("en/index.html"),
    readOutput("it/dashboard/index.html"),
    readOutput("en/dashboard/index.html"),
  ]);

assert(
  customDomain ? cname?.trim() === customDomain : cname === null,
  "invalid custom domain configuration",
);
assert(italian.includes('<html lang="it"'), "Italian lang attribute missing");
assert(english.includes('<html lang="en"'), "English lang attribute missing");
assert(
  italianDashboard.includes('content="noindex, nofollow"'),
  "Italian dashboard must be noindex",
);
assert(
  englishDashboard.includes('content="noindex, nofollow"'),
  "English dashboard must be noindex",
);
assert(!sitemap.includes("/dashboard/"), "dashboard present in sitemap");

const profiles = JSON.parse(
  await readFile(resolve("src/generated/public-profiles.json"), "utf8"),
);
for (const profile of profiles) {
  const route = `${profile.slug}-${profile.pubkey.slice(0, 8)}`;
  for (const locale of ["it", "en"]) {
    const url = `${publicSiteUrl}/${locale}/community/${route}/`;
    assert(
      sitemap.includes(url) === (profile.verified === true),
      `sitemap verification mismatch for ${url}`,
    );
    await requireFile(`${locale}/community/${route}/index.html`);
  }
}

const fixtureMarkers = [
  "BitPolito Public",
  "Bitcoin Valley Preview",
  "sponsor@example.com",
  "e493dbf1c10d80f3581e4904930b1404cc6c13900ee0758474fa94abe8c4cd13",
];
const staticFiles = await import("node:fs/promises").then(({ readdir }) =>
  readdir(resolve(out, "_next/static/chunks"), {
    recursive: true,
    withFileTypes: true,
  }),
);
for (const entry of staticFiles) {
  if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
  const content = await readFile(
    resolve(entry.parentPath, entry.name),
    "utf8",
  );
  assert(
    !fixtureMarkers.some((marker) => content.includes(marker)),
    `E2E fixture found in ${entry.name}`,
  );
}

console.log("Static export validation passed.");
