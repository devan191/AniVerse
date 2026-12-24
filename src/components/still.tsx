import type { StillImage } from "@/lib/types";

const srcSet = (image: StillImage, format: "avif" | "webp") =>
  image.widths.map((w) => `${image.base}-${w}.${format} ${w}w`).join(", ");

type Props = {
  image: StillImage;
  alt: string;
  /** How wide the picture is on screen, so the browser fetches the right file. */
  sizes: string;
  /** Only for the one picture that is visible first on a page. */
  priority?: boolean;
  className?: string;
};

/**
 * A picture with pre-built AVIF and WebP files at several widths.
 *
 * We build sizes ahead of time instead of using next/image because the free
 * hosting plan caps on-demand image conversions. Width and height are always
 * set, so nothing jumps while a picture loads.
 */
export function Still({ image, alt, sizes, priority = false, className }: Props) {
  const fallback = image.widths.find((w) => w >= 640) ?? image.widths.at(-1);
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={srcSet(image, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(image, "webp")} sizes={sizes} />
      <img
        src={`${image.base}-${fallback}.webp`}
        alt={alt}
        width={image.width}
        height={image.height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        className={className}
        style={{ backgroundColor: image.color }}
      />
    </picture>
  );
}
