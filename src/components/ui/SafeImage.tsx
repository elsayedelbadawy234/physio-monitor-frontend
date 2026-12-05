import { useI18n } from "../../i18n";
import { useState } from "react";
import type { ImgHTMLAttributes } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "../../utils/cn";

interface SafeImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  /** Eager only for above-the-fold images. */
  priority?: boolean;
}

/** Image with lazy loading, async decode and a visible fallback if the file fails to load. */
export default function SafeImage({ src, alt, priority = false, className, onError, ...rest }: SafeImageProps) {
  const { t } = useI18n();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return (
      <div role="img" aria-label={t("{alt} (image unavailable)", { alt })} className={cn("flex flex-col items-center justify-center gap-2 text-muted", className)}>
        <ImageOff aria-hidden="true" className="icon-lg" />
        <span className="text-[12px]">{t("Illustration unavailable")}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={className}
      onError={(e) => {
        setFailedSrc(src);
        onError?.(e);
      }}
      {...rest}
    />
  );
}
