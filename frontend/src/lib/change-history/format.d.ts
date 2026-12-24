export const targetTypeLabels: Record<string, string>;
export const actionTypeLabels: Record<string, string>;
export const fieldLabels: Record<string, string>;
export function getTargetTypeLabel(type: string): string;
export function getActionTypeLabel(type: string): string;
export function formatChangeValue(value: unknown): string;
export function buildChangeRows(
  before: unknown,
  after: unknown,
): Array<{
  key: string;
  label: string;
  before: string;
  after: string;
}>;
