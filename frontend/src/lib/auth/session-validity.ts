export function shouldInvalidateSessionForPasswordChange(passwordChangedAt?: Date | null, issuedAtSeconds?: number) {
  if (!passwordChangedAt || typeof issuedAtSeconds !== "number") {
    return false;
  }

  return Math.floor(passwordChangedAt.getTime() / 1000) > issuedAtSeconds;
}
