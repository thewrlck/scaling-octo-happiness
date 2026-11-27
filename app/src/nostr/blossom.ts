import { z } from "zod";
import type { Event, EventTemplate } from "nostr-tools";

const descriptorSchema = z.object({
  url: z.url(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  size: z.number().int().nonnegative(),
  type: z.string(),
  uploaded: z.number().int(),
});

export type BlossomDescriptor = z.infer<typeof descriptorSchema>;

function toHex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function base64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
}

export async function uploadToBlossom(input: {
  file: File;
  server: string;
  signEvent(event: EventTemplate): Promise<Event>;
}): Promise<BlossomDescriptor> {
  const server = input.server.replace(/\/+$/, "");
  const hash = toHex(await crypto.subtle.digest("SHA-256", await input.file.arrayBuffer()));
  const hostname = new URL(server).hostname.toLowerCase();
  const now = Math.floor(Date.now() / 1000);
  const authorization = await input.signEvent({
    kind: 24242,
    created_at: now,
    content: `Upload ${input.file.name} to ${hostname}`,
    tags: [
      ["t", "upload"],
      ["expiration", String(now + 5 * 60)],
      ["server", hostname],
      ["x", hash],
    ],
  });

  if (process.env.NEXT_PUBLIC_E2E === "1") {
    const extension = input.file.name.split(".").pop() ?? "bin";
    return {
      url: `https://blossom.test/${hash}.${extension}`,
      sha256: hash,
      size: input.file.size,
      type: input.file.type || "application/octet-stream",
      uploaded: now,
    };
  }

  const response = await fetch(`${server}/upload`, {
    method: "PUT",
    headers: {
      Authorization: `Nostr ${base64Url(JSON.stringify(authorization))}`,
      "Content-Type": input.file.type || "application/octet-stream",
      "X-SHA-256": hash,
    },
    body: input.file,
  });
  if (!response.ok) {
    throw new Error(
      response.headers.get("X-Reason") ?? `BLOSSOM_UPLOAD_${response.status}`,
    );
  }
  const descriptor = descriptorSchema.parse(await response.json());
  if (descriptor.sha256 !== hash) throw new Error("BLOSSOM_HASH_MISMATCH");
  return descriptor;
}
