import { TEST_BACKEND } from "../lib/testBackend";

/**
 * Only treat coverUrl as valid for display if it is an HTTP(S) URL.
 * Ignore file:// paths and empty values so we fall back to coverKey.
 */
export function isValidCoverUrl(url: string | null | undefined): boolean {
  if (url == null || typeof url !== "string" || url.trim() === "") return false;
  const trimmed = url.trim();
  // The test version keeps uploaded pictures inside the browser.
  if (TEST_BACKEND && trimmed.startsWith("data:image/")) return true;
  return trimmed.startsWith("http://") || trimmed.startsWith("https://");
}
