import { erdExchangeSchema, type ErdExchangeDocument } from "./schema.ts";

export function parseJsonExchangeDocuments(content: string): ErdExchangeDocument[] {
  return [erdExchangeSchema.parse(JSON.parse(content))];
}

export function serializeJsonExchangeDocument(document: ErdExchangeDocument) {
  return JSON.stringify(document, null, 2);
}
