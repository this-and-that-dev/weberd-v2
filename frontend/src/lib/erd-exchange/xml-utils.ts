export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function unescapeXml(value: string) {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

export type XmlElementMatch = {
  attrs: Record<string, string>;
  body: string;
};

export function readXmlElements(content: string, tagName: string): XmlElementMatch[] {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`<(?:[\\w.-]+:)?${escapedTag}\\b([^>]*)>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escapedTag}>`, "g");
  return [...content.matchAll(pattern)].map((match) => ({
    attrs: readXmlAttrs(match[1]),
    body: match[2],
  }));
}

export function readXmlAttrs(value: string) {
  const attrs: Record<string, string> = {};
  for (const match of value.matchAll(/([\w:.]+)="([^"]*)"/g)) {
    attrs[match[1]] = unescapeXml(match[2]);
  }

  return attrs;
}

export function firstXmlText(content: string, ...path: string[]) {
  let current = content;
  for (const tagName of path) {
    const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = current.match(new RegExp(`<(?:[\\w.-]+:)?${escapedTag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escapedTag}>`));
    if (!match) {
      return null;
    }
    current = match[1];
  }

  return unescapeXml(current.trim());
}

export function firstNonEmptyXmlText(content: string, tagNames: string[]) {
  for (const tagName of tagNames) {
    const value = firstXmlText(content, tagName);
    if (value) {
      return value;
    }
  }

  return null;
}

export function readIndexedTextList(content: string, tagName: string) {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...content.matchAll(new RegExp(`<(?:[\\w.-]+:)?${escapedTag}\\b([^>]*)>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escapedTag}>`, "g"))]
    .map((match) => ({
      index: numberOrNull(readXmlAttrs(match[1]).index) ?? 0,
      value: unescapeXml(match[2].trim()),
    }))
    .sort((left, right) => left.index - right.index)
    .map((item) => item.value)
    .filter(Boolean);
}

export function parseColumnType(datatype: string) {
  const normalized = datatype.trim();
  const match = normalized.match(/^([a-zA-Z ]+)\((\d+)(?:\s*,\s*(\d+))?\)$/);
  if (!match) {
    return {
      type: normalized,
      length: null,
      precision: null,
      scale: null,
    };
  }

  const type = match[1].trim();
  const firstNumber = Number(match[2]);
  const secondNumber = match[3] ? Number(match[3]) : null;
  if (type.toLocaleLowerCase("en-US") === "decimal" || type.toLocaleLowerCase("en-US") === "numeric") {
    return {
      type,
      length: null,
      precision: Number.isFinite(firstNumber) ? firstNumber : null,
      scale: secondNumber !== null && Number.isFinite(secondNumber) ? secondNumber : null,
    };
  }

  return {
    type,
    length: Number.isFinite(firstNumber) ? firstNumber : null,
    precision: null,
    scale: null,
  };
}

export function splitXmlRefs(value: string) {
  return value.split(/\s+/).map((item) => item.trim()).filter(Boolean);
}

export function numberOrNull(value: string | undefined) {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function findConstraintWithSameColumnSet<T extends { columnKeys: string[] }>(
  constraints: T[],
  columnKeys: string[],
) {
  const columnKeySet = new Set(columnKeys);

  return constraints.find((constraint) => {
    if (constraint.columnKeys.length !== columnKeys.length) {
      return false;
    }

    return constraint.columnKeys.every((columnKey) => columnKeySet.has(columnKey));
  });
}

export function normalizeXmlId(value: string, fallback: () => string) {
  return /^_[A-Za-z0-9_.-]+$/.test(value) ? value : fallback();
}

export function escapeXmlAttr(value: string) {
  return escapeXml(value).replaceAll("\"", "&quot;");
}
