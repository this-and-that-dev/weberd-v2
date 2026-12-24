export function normalizeCallbackUrl(callbackUrl?: string) {
  if (!callbackUrl) {
    return undefined;
  }

  if (!callbackUrl.startsWith("/") || callbackUrl.startsWith("//")) {
    return "/projects";
  }

  return callbackUrl;
}
