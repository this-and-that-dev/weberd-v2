import type { ErdExchangeFormat } from "./schema.ts";

export function normalizeExchangeFormat(format: string | null | undefined, fileName = ""): ErdExchangeFormat | null {
  if (format === "json" || format === "erwin-xml" || format === "cwm-xmi" || format === "ddl") {
    return format;
  }

  const normalizedFormat = format?.trim().toLocaleLowerCase("en-US");
  if (normalizedFormat === "sql" || normalizedFormat === "ddl") {
    return "ddl";
  }

  if (normalizedFormat === "cwm" || normalizedFormat === "cwmxmi" || normalizedFormat === "cwm_xmi") {
    return "cwm-xmi";
  }

  const lowerName = fileName.toLocaleLowerCase("en-US");
  if (lowerName.includes("cwm") && lowerName.includes("xmi")) {
    return "cwm-xmi";
  }

  if (lowerName.endsWith(".json")) {
    return "json";
  }

  if (lowerName.endsWith(".sql") || lowerName.endsWith(".ddl")) {
    return "ddl";
  }

  if (lowerName.endsWith(".xmi")) {
    return "cwm-xmi";
  }

  if (lowerName.endsWith(".xml")) {
    return "erwin-xml";
  }

  return null;
}

export function detectErdExchangeFormat(content: string, fileName = "", format?: string | null): ErdExchangeFormat | null {
  const explicitFormat = normalizeExchangeFormat(format);
  if (explicitFormat) {
    return explicitFormat;
  }

  const trimmedContent = content.trimStart().replace(/^\uFEFF/, "");
  const lowerContent = trimmedContent.toLocaleLowerCase("en-US");

  if (trimmedContent.length === 0) {
    return null;
  }

  if (trimmedContent.startsWith("{")) {
    return "json";
  }

  if (/\bcreate\s+table\b/i.test(trimmedContent)) {
    return "ddl";
  }

  const hasTag = (pattern: RegExp) => pattern.test(trimmedContent);

  const cwmSignals = [
    { score: 9, matched: hasTag(/<\s*xmlns[:.]?cwmrdb\s*=\s*["'][^"']*["']/i) },
    { score: 8, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?xmi\b/i) && hasTag(/<\s*(?:[a-z0-9._-]+:)?cwmrdb:catalog\b/i) },
    { score: 8, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?cwmrdb:schema\b/i) },
    { score: 8, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?cwmrdb:table\b/i) },
    { score: 7, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?cwm:|<\s*xmlns[:.]?cwm\s*=/i) },
    { score: 6, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?sqlindex\b/i) },
    { score: 5, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?primarykey\b/i) },
    { score: 4, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?foreignkey\b/i) },
    { score: 4, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?cwmrdb:[a-z0-9._-]+\b/i) },
    { score: 2, matched: hasTag(/xmi\.id\s*=/i) },
  ];

  const erwinSignals = [
    { score: 10, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?erwinmodel\b/i) },
    { score: 8, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?erwin\b/i) },
    { score: 7, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?subject_area\b/i) || hasTag(/<\s*(?:[a-z0-9._-]+:)?subjectarea\b/i) },
    { score: 6, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?entityprops\b/i) && hasTag(/<\s*(?:[a-z0-9._-]+:)?relationshipprops\b/i) },
    { score: 5, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?modelprops\b/i) },
    { score: 4, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?key_group\b/i) },
    { score: 4, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?entity\b/i) && hasTag(/<\s*(?:[a-z0-9._-]+:)?attribute\b/i) && hasTag(/<\s*(?:[a-z0-9._-]+:)?attributeprops\b/i) },
    { score: 3, matched: hasTag(/<\s*(?:[a-z0-9._-]+:)?modeldiagram\b/i) || hasTag(/<\s*(?:[a-z0-9._-]+:)?model_graph\b/i) },
  ];

  const cwmScore = cwmSignals.reduce((sum, signal) => (signal.matched ? sum + signal.score : sum), 0);
  const erwinScore = erwinSignals.reduce((sum, signal) => (signal.matched ? sum + signal.score : sum), 0);

  if (cwmScore >= 10 || (cwmScore >= 6 && cwmScore > erwinScore + 1)) {
    return "cwm-xmi";
  }

  if (erwinScore >= 10 || (erwinScore >= 6 && erwinScore > cwmScore + 1)) {
    return "erwin-xml";
  }

  if (cwmScore > erwinScore) {
    return "cwm-xmi";
  }
  if (erwinScore > cwmScore) {
    return "erwin-xml";
  }

  const extensionFormat = normalizeExchangeFormat(undefined, fileName);
  if (extensionFormat) {
    return extensionFormat;
  }

  if (lowerContent.includes("cwmrdb")) {
    return "cwm-xmi";
  }

  if (lowerContent.includes("erwin")) {
    return "erwin-xml";
  }

  return null;
}
