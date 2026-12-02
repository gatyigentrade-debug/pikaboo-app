import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";

/**
 * Resolves a stored photo value to a viewable URL.
 *
 * Handles both formats:
 * - Public URLs (http/https): returned directly, never expire.
 * - Private file URIs: resolved via CreateFileSignedUrl (temporary signed URL).
 *
 * Existing photos stored as public URLs continue to work. New uploads stored
 * as private file URIs are resolved on demand.
 */
export function useSignedUrl(value) {
  const isPublicUrl = typeof value === "string" && value.startsWith("http");
  const [url, setUrl] = useState(isPublicUrl ? value : null);

  useEffect(() => {
    if (!value) {
      setUrl(null);
      return;
    }
    if (typeof value === "string" && value.startsWith("http")) {
      setUrl(value);
      return;
    }
    // Private file URI — resolve to signed URL
    let cancelled = false;
    setUrl(null);
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: value })
      .then(({ signed_url }) => {
        if (!cancelled) setUrl(signed_url);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => { cancelled = true; };
  }, [value]);

  return url;
}