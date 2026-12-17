const REDIRECT_BASE_URL = "https://redirect-validation.invalid";

export function sanitizeRedirectTo(value: unknown): string | null;
export function sanitizeRedirectTo(value: unknown, fallback: string): string;
export function sanitizeRedirectTo(value: unknown, fallback: null): string | null;
export function sanitizeRedirectTo(
  value: unknown,
  fallback: string | null = null,
): string | null {
  if (typeof value !== "string") return fallback;

  const path = value.trim();
  if (!path.startsWith("/")) return fallback;

  try {
    const baseUrl = new URL(REDIRECT_BASE_URL);
    const targetUrl = new URL(path, baseUrl);
    if (targetUrl.origin !== baseUrl.origin) return fallback;

    const safePath = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
    if (!safePath.startsWith("/") || safePath.startsWith("//")) return fallback;

    return safePath;
  } catch {
    return fallback;
  }
}
