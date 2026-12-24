import { ProductIllustration } from "@/components/product-illustration";
import type { ItemSpot } from "@/lib/preview-layout";
import { previewPhoto } from "@/lib/preview-photos";

export function PreviewProductImage({
  product,
  spot,
  hanging,
}: {
  product: { kind: string; illustrationNo: number; color: string };
  spot: ItemSpot;
  hanging: boolean;
}) {
  const photo = hanging ? undefined : previewPhoto(product);
  if (!photo) {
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
    <image
      data-product-photo={photo}
      href={`/preview-assets/products/${photo}.webp`}
      x={spot.cx - width / 2}
      y={spot.baseY - height * (1 - bottomInset)}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    />
  );
}
