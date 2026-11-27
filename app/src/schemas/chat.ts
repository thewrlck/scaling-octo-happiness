import { z } from "zod";
import { protocolSchemas } from "@/config/protocol";

const hex64Schema = z.string().regex(/^[a-f0-9]{64}$/);

export const chatMessagePayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.chatMessage),
    version: z.literal(1),
    id: z.string().uuid(),
    conversationId: z.string().min(1).max(140),
    recipientPubkey: hex64Schema,
    text: z.string().trim().min(1).max(4_000),
    sentAt: z.number().int().positive(),
  })
  .strict();

export const chatReadPayloadSchema = z
  .object({
    schema: z.literal(protocolSchemas.chatRead),
    version: z.literal(1),
    conversationId: z.string().min(1).max(140),
    messageId: z.string().uuid(),
    readAt: z.number().int().positive(),
  })
  .strict();

export const chatInboxPayloadSchema = z.discriminatedUnion("schema", [
  chatMessagePayloadSchema,
  chatReadPayloadSchema,
]);

export type ChatMessagePayload = z.infer<typeof chatMessagePayloadSchema>;
export type ChatReadPayload = z.infer<typeof chatReadPayloadSchema>;
export type ChatInboxPayload = z.infer<typeof chatInboxPayloadSchema>;
