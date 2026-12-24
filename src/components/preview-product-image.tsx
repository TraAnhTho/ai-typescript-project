import { useId } from "react";
import { PhotoTintFilter } from "@/components/photo-tint-filter";
import { ProductIllustration } from "@/components/product-illustration";
import type { ItemSpot } from "@/lib/preview-layout";
import { resolvePreviewPhoto } from "@/lib/preview-photos";

export function PreviewProductImage({
  product,
  spot,
  hanging,
}: {
  product: { kind: string; illustrationNo: number; color: string };
  spot: ItemSpot;
  hanging: boolean;
}) {
  const filterId = `tint-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const resolved = hanging ? null : resolvePreviewPhoto(product);
  if (!resolved) {
    return (
      <g transform={`translate(${spot.x} ${spot.y})`}>
        <ProductIllustration
          kind={product.kind}
          illustrationNo={product.illustrationNo}
          color={product.color}
          size={spot.size}
        />
      </g>
    );
  }

  const { photo, tint } = resolved;
  const narrow = product.kind === "candle" && product.illustrationNo === 2;
  const tall =
    product.kind === "plush" || (product.kind === "candle" && product.illustrationNo === 1);
  const width = spot.size * (narrow ? 0.72 : 1);
  const height = spot.size * (tall ? 1 : narrow ? 0.74 : 0.86);
  const bottomInset = [
    "jar-candle-pink",
    "jar-candle-cream",
    "chocolate-box-wine-red",
    "bear-cream",
  ].includes(photo)
    ? 0.038
    : 0.009;
  return (
    <>
      {tint ? (
        <defs>
          <PhotoTintFilter id={filterId} hex={tint} />
        </defs>
      ) : null}
      <image
        data-product-photo={photo}
        data-product-tint={tint}
        href={`/preview-assets/products/${photo}.webp`}
        x={spot.cx - width / 2}
        y={spot.baseY - height * (1 - bottomInset)}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMax meet"
        filter={tint ? `url(#${filterId})` : undefined}
        aria-hidden="true"
      />
    </>
  );
}
