import { COLORS, type ColorKey } from "@/lib/catalog";

// 登録された種類・形・色がそろうときだけ写真を使う。
const photos: Readonly<Record<string, string>> = {
  "candle:1:cream": "taper-cream",
  "candle:1:wine_red": "taper-wine-red",
  "candle:2:pink": "jar-candle-pink",
  "candle:2:cream": "jar-candle-cream",
  "bath_soap:1:light_pink": "soap-light-pink",
  "bath_soap:1:light_purple": "soap-light-purple",
  "bath_soap:2:green": "pump-bottle-green",
  "bath_soap:2:cream": "pump-bottle-cream",
  "sweets:1:wine_red": "chocolate-box-wine-red",
  "sweets:1:navy": "chocolate-box-navy",
  "sweets:2:light_pink": "candy-pouch-light-pink",
  "sweets:2:wine_red": "candy-pouch-wine-red",
  "plush:1:cream": "bear-cream",
  "plush:1:brown": "bear-brown",
  "plush:2:white": "rabbit-white",
  "plush:2:light_pink": "rabbit-light-pink",
  "tableware:1:light_pink": "mug-light-pink",
  "tableware:1:green": "mug-green",
  "tableware:2:white": "plate-white",
  "tableware:2:navy": "plate-navy",
  "towel:1:cream": "towel-cream",
  "towel:1:light_pink": "towel-light-pink",
  "towel:2:light_purple": "handkerchief-light-purple",
  "towel:2:cream": "handkerchief-cream",
  "stationery:1:pink": "card-pink",
  "stationery:1:cream": "card-cream",
  "stationery:2:navy": "notebook-navy",
  "stationery:2:light_pink": "notebook-light-pink",
  "gift_box:1:wine_red": "gift-box-wine-red",
  "gift_box:1:cream": "gift-box-cream",
  "gift_box:2:light_pink": "gift-bag-light-pink",
  "gift_box:2:wine_red": "gift-bag-wine-red",
};

type PhotoProduct = { kind: string; illustrationNo: number; color: string };

export function previewPhoto(product: PhotoProduct) {
  return photos[`${product.kind}:${product.illustrationNo}:${product.color}`];
}

// 同じ種類・形の写真を、白っぽい色を優先して 1 枚選ぶ（色を重ねるための元の写真）
function basePhoto(kind: string, illustrationNo: number) {
  const keys = Object.keys(photos).filter((k) => k.startsWith(`${kind}:${illustrationNo}:`));
  const neutral = keys.find((k) => /:(cream|white)$/.test(k));
  const key = neutral ?? keys[0];
  return key ? photos[key] : undefined;
}

// 色が合う写真があればそのまま使う。なければ、同じ種類・形の写真に、商品の色を重ねる。
export function resolvePreviewPhoto(
  product: PhotoProduct,
): { photo: string; tint?: string } | null {
  const exact = previewPhoto(product);
  if (exact) return { photo: exact };
  const base = basePhoto(product.kind, product.illustrationNo);
  const hex = COLORS[product.color as ColorKey]?.hex;
  if (!base || !hex) return null;
  return { photo: base, tint: hex };
}
