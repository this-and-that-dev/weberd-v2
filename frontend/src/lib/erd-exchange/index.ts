import { erdExchangeSchema, type ErdExchangeDocument, type ErdExchangeFormat } from "./schema.ts";
import { parseCwmXmiDocuments, serializeCwmXmiDocument } from "./cwm-xmi.ts";
import { parseDdlExchangeDocuments, type DdlParseOptions } from "./ddl.ts";
import { parseErwinXmlDocuments, serializeErwinXmlDocument } from "./erwin-xml.ts";
import { parseJsonExchangeDocuments, serializeJsonExchangeDocument } from "./json.ts";
import { unescapeXml } from "./xml-utils.ts";

export * from "./schema.ts";
export * from "./detect.ts";
export * from "./limits.ts";
export * from "./metadata.ts";
export * from "./preview.ts";

export { parseDdlExchangeDocuments } from "./ddl.ts";

export function parseErdExchangeDocument(content: string, format: ErdExchangeFormat, options?: DdlParseOptions) {
  const [document] = parseErdExchangeDocuments(content, format, options);
  if (!document) {
    throw new Error("ERD 파일에서 가져올 데이터를 찾을 수 없습니다.");
  }

  return document;
}

export function parseErdExchangeDocuments(content: string, format: ErdExchangeFormat, options?: DdlParseOptions): ErdExchangeDocument[] {
  if (format === "json") {
    return parseJsonExchangeDocuments(content);
  }

  if (format === "ddl") {
    return parseDdlExchangeDocuments(content, options);
  }

  if (format === "cwm-xmi") {
    return parseCwmXmiDocuments(content);
  }

  if (format === "erwin-xml") {
    return parseErwinXmlDocuments(content);
  }

  const jsonMatch = content.match(/<weberd-json>([\s\S]*?)<\/weberd-json>/);
  if (!jsonMatch) {
    throw new Error(format === "cwm-xmi" ? "지원하지 않는 CWM XMI 구조입니다." : "지원하지 않는 ERwin XML 구조입니다.");
  }

  return [erdExchangeSchema.parse(JSON.parse(unescapeXml(jsonMatch[1])))];
}

export function serializeErdExchangeDocument(document: ErdExchangeDocument, format: ErdExchangeFormat) {
  if (format === "json") {
    return serializeJsonExchangeDocument(document);
  }

  if (format === "cwm-xmi") {
    return serializeCwmXmiDocument(document);
  }

  return serializeErwinXmlDocument(document);
}
