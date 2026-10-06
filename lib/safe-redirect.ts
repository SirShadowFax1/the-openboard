/** Only allow same-site relative paths ("/play/abc"), never "//evil.com" or absolute URLs. */
export function safeNext(value: unknown, fallback = "/profile"): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : fallback;
}
