export function normalizeEmail(value: string): string;
export function normalizePhoneNumber(value: string): string;
export function encryptUserPii(value: string, env?: NodeJS.ProcessEnv | Record<string, string>): string;
export function decryptUserPii(
  encryptedValue: string,
  env?: NodeJS.ProcessEnv | Record<string, string>,
): string;
export function getUserPiiHash(value: string, env?: NodeJS.ProcessEnv | Record<string, string>): string;
