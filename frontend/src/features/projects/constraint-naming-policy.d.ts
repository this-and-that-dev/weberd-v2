export type ConstraintPolicyType = "PRIMARY_KEY" | "UNIQUE" | "INDEX";

export type ConstraintPolicyRule = {
  type: ConstraintPolicyType;
  prefix: string;
  separator: string;
  format?: string | null;
};

export type ConstraintPolicyRow = ConstraintPolicyRule & {
  label: string;
  format: string;
  preview: string;
  exampleDescription: string;
};

export type ConstraintBulkRenameTable = {
  id: string;
  name: string;
  constraints: {
    id: string;
    type: ConstraintPolicyType;
    columns: {
      name: string;
      sortOrder?: number | null;
    }[];
  }[];
};

export type ConstraintBulkRenameItem = {
  constraintId: string;
  nextName: string;
};

export const constraintPolicyTypes: ConstraintPolicyType[];

export const constraintPolicyReservedTokens: {
  value: string;
  description: string;
}[];

export function normalizeConstraintPolicyInput(prefix: unknown, separator: unknown): {
  prefix: string;
  separator: string;
};

export function parseConstraintPolicyFormat(format: unknown, type: ConstraintPolicyType): {
  prefix: string;
  separator: string;
};

export function buildConstraintPolicyPreviewFromFormat(format: unknown): string;

export function buildConstraintPolicyRows(rules: ConstraintPolicyRule[]): ConstraintPolicyRow[];

export function buildConstraintBulkRenamePlan(
  tables: ConstraintBulkRenameTable[],
  rules: ConstraintPolicyRule[],
): ConstraintBulkRenameItem[];
