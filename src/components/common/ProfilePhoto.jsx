import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSignedUrl } from "@/hooks/useSignedUrl";

/**
 * Renders a real uploaded photo, or a neutral silhouette when there is none.
 * Handles both public URLs (existing photos) and private file URIs (new
 * uploads) by resolving the latter to signed URLs on demand.
 */
export default function ProfilePhoto({ src, alt = "", className = "", iconClassName = "w-1/3 h-1/3" }) {
  const resolvedUrl = useSignedUrl(src);
  if (resolvedUrl) {
    return <img src={resolvedUrl} alt={alt} className={className} />;
  }
  return (
    <div
      role="img"
      aria-label={alt ? `${alt} — no photo` : "No photo"}
      className={cn("flex items-center justify-center bg-secondary overflow-hidden", className)}
    >
      <UserRound className={cn("text-muted-foreground/50", iconClassName)} />
    </div>
  );
}