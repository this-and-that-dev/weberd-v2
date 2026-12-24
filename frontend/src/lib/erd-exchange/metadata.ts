import type { ErdExchangeFormat } from "./schema.ts";

export function exchangeContentType(format: ErdExchangeFormat) {
  return format === "json" ? "application/json; charset=utf-8" : "application/xml; charset=utf-8";
}

export function exchangeFileExtension(format: ErdExchangeFormat) {
  if (format === "json") {
    return "json";
  }

  return format === "cwm-xmi" ? "xmi" : "xml";
}
