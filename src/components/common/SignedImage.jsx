import { useSignedUrl } from "@/hooks/useSignedUrl";
import { cn } from "@/lib/utils";

/**
 * Renders an image from either a public URL or a private file URI.
 * Shows a shimmering placeholder while a signed URL is being resolved.
 */
export default function SignedImage({ src, alt = "", className = "", placeholderClassName = "" }) {
  const url = useSignedUrl(src);
  if (url) {
    return <img src={url} alt={alt} className={className} />;
  }
  return <div className={cn("bg-secondary animate-pulse", className, placeholderClassName)} />;
}