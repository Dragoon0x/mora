import type { ReactNode } from "react";
import { useAssetUrl } from "@/assets/AssetRegistry";
import { cn } from "@/lib/cn";
import { ImageOff, Video, Loader2 } from "lucide-react";

interface MediaPreviewProps {
  assetId?: string | null;
  kind: "image" | "video";
  fit?: "cover" | "contain";
  height?: number | string;
  className?: string;
  placeholder?: ReactNode;
  loading?: boolean;
}

export function MediaPreview({
  assetId,
  kind,
  fit = "cover",
  height = 160,
  className,
  placeholder,
  loading,
}: MediaPreviewProps): ReactNode {
  const url = useAssetUrl(assetId ?? null);

  if (loading) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-mora-bg-elev-2 text-mora-fg-faint",
          className,
        )}
        style={{ height }}
      >
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  if (!assetId || !url) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-mora-bg-elev-2 text-mora-fg-faint text-[11px] gap-1",
          className,
        )}
        style={{ height }}
      >
        {placeholder ?? (
          <>
            {kind === "image" ? <ImageOff size={16} /> : <Video size={16} />}
            <span>{kind === "image" ? "No image yet" : "No video yet"}</span>
          </>
        )}
      </div>
    );
  }

  if (kind === "video") {
    return (
      <video
        src={url}
        className={cn("w-full bg-black", className)}
        style={{ height, objectFit: fit }}
        controls
        playsInline
        muted
        loop
      />
    );
  }

  return (
    <img
      src={url}
      alt=""
      className={cn("w-full bg-mora-bg-elev-2", className)}
      style={{ height, objectFit: fit }}
      draggable={false}
    />
  );
}
