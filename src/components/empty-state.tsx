import type { ReactNode } from "react";

// 1 件もないときの案内: 小さな絵、文、ボタン
export function EmptyState({
  illustration,
  message,
  children,
}: {
  illustration: ReactNode;
  message: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-card border-2 border-dashed border-line bg-card px-5 py-10 text-center">
      <div
        aria-hidden
        className="grid size-20 place-items-center rounded-2xl bg-sage/25 shadow-tile"
      >
        {illustration}
      </div>
      <p className="text-base text-ink">{message}</p>
      <div className="w-full sm:w-auto">{children}</div>
    </section>
  );
}
