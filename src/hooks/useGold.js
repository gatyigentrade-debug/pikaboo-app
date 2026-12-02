import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";

/**
 * Read-only Gold membership status. Gold is now granted server-side by the
 * validatePurchase backend function after Google Play receipt verification —
 * the client can no longer activate Gold directly.
 */
export function useGold() {
  const [isGold, setIsGold] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then((user) => {
      const goldActive =
        user?.is_gold === true &&
        (!user?.gold_expires_at || new Date(user.gold_expires_at) > new Date());
      setIsGold(goldActive);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  return { isGold, loading };
}