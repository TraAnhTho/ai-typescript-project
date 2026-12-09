import type { ComponentProps } from "react";

// 画面のまとまりを入れる、クリーム色のカード（四すみにレース風の飾り）
// flush: 中身（表など）がカードの端まで広がるとき、余白をなくす
export function Card({
  className = "",
  flush = false,
  ...props
}: ComponentProps<"section"> & { flush?: boolean }) {
  return (
    <section
      className={`lace-corners rounded-card border border-line bg-card shadow-card ${flush ? "" : "p-5 sm:p-6"} ${className}`.trim()}
      {...props}
    />
  );
}
