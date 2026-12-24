"use client";

import { useState } from "react";
import { ProductPhoto } from "@/components/product-illustration";
import type { PreviewProduct } from "@/components/fixture-preview";
import { productKindLabel } from "@/lib/catalog";
import type { Cell } from "@/lib/plan-edit";
import { moveOrSwap } from "@/lib/plan-edit";

type Selection = Record<string, number>;
type Brush = number | "erase" | null;

// 保存した陳列計画の、置き場所を直す部品。
// ① 上のボタンで商品（または「空にする」）を選び、区画をタップすると、置ける（消せる）。
// ② 商品のある区画をタップしてから、動かす先の区画をタップすると、動かせる（先に商品があれば、入れ替わる）。
// 選べる商品は、この計画で使っている商品だけ。商品を変えるのではなく、置き場所を直す。
export function LayoutEditor({
  cells,
  selection,
  palette,
  products,
  disabled,
  changed,
  onChange,
  onReset,
}: {
  cells: readonly Cell[];
  selection: Selection;
  palette: readonly PreviewProduct[];
  products: readonly PreviewProduct[];
  disabled?: boolean;
  changed: boolean;
  onChange: (next: Selection) => void;
  onReset: () => void;
}) {
  const [brush, setBrush] = useState<Brush>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const byId = new Map(products.map((p) => [p.id, p]));
  const nameOf = (id: number | undefined) => (id === undefined ? undefined : byId.get(id)?.name);

  function chooseBrush(next: Brush) {
    setPicked(null);
    setBrush((current) => (current === next ? null : next));
  }

  function tap(cell: Cell) {
    if (disabled) return;
    const here = selection[cell.key];
    if (brush === "erase") {
      if (here === undefined) return;
      const next = { ...selection };
      delete next[cell.key];
      onChange(next);
      return;
    }
    if (typeof brush === "number") {
      if (here !== brush) onChange({ ...selection, [cell.key]: brush });
      return;
    }
    if (picked === null) {
      if (here !== undefined) setPicked(cell.key);
      return;
    }
    if (picked !== cell.key) onChange(moveOrSwap(selection, picked, cell.key));
    setPicked(null);
  }

  const hint =
    brush === "erase"
      ? "空にしたい区画をタップしてください。"
      : typeof brush === "number"
        ? `「${nameOf(brush) ?? ""}」を置きたい区画をタップしてください。`
        : picked !== null
          ? `「${nameOf(selection[picked]) ?? ""}」を動かす先の区画をタップしてください。同じ区画をもう一度タップすると、やめられます。`
          : "商品のある区画をタップしてから、動かす先をタップすると、動かせます。商品のボタンを選ぶと、区画に置けます。";

  const rows = groupRows(cells);
  const columns = COLUMNS[Math.min(Math.max(...rows.map((row) => row.cells.length), 1), 6)];

  return (
    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold text-ink">商品の置き場所</legend>

      <div className="flex flex-wrap gap-2" role="group" aria-label="置く商品を選ぶ">
        {palette.map((product) => (
          <button
            key={product.id}
            type="button"
            aria-pressed={brush === product.id}
            aria-label={`${product.name}を置く`}
            onClick={() => chooseBrush(product.id)}
            className={`flex min-h-11 items-center gap-2 rounded-lg border px-2 text-sm ${
              brush === product.id
                ? "border-primary bg-primary/10 font-semibold"
                : "border-line bg-white"
            }`}
          >
            <ProductPhoto
              kind={product.kind}
              color={product.color}
              illustrationNo={product.illustrationNo}
              size={28}
            />
            <span className="max-w-32 truncate">{product.name}</span>
          </button>
        ))}
        <button
          type="button"
          aria-pressed={brush === "erase"}
          onClick={() => chooseBrush("erase")}
          className={`min-h-11 rounded-lg border px-3 text-sm ${
            brush === "erase"
              ? "border-primary bg-primary/10 font-semibold"
              : "border-line bg-white"
          }`}
        >
          空にする
        </button>
      </div>

      <p aria-live="polite" className="text-xs text-muted">
        {hint}
      </p>

      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <div key={row.title} className="flex items-stretch gap-2">
            <span className="w-12 shrink-0 self-center text-xs font-semibold text-muted">
              {row.title}
            </span>
            <div className={`grid flex-1 ${columns} gap-1.5`}>
              {row.cells.map((cell) => {
                const id = selection[cell.key];
                const product = id === undefined ? undefined : byId.get(id);
                const isPicked = picked === cell.key;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    aria-label={`${cell.label}：${product?.name ?? "空"}`}
                    aria-pressed={isPicked}
                    onClick={() => tap(cell)}
                    className={`flex min-h-14 min-w-11 flex-col items-center justify-center rounded-lg border px-1 py-1 ${
                      isPicked
                        ? "border-primary bg-primary/10 ring-2 ring-primary"
                        : product
                          ? "border-line bg-sage/25"
                          : "border-dashed border-line bg-white/60"
                    }`}
                  >
                    {product ? (
                      <>
                        <ProductPhoto
                          kind={product.kind}
                          color={product.color}
                          illustrationNo={product.illustrationNo}
                          size={32}
                        />
                        <span className="w-full truncate text-center text-[10px] leading-tight">
                          {productKindLabel(product.kind)}
                        </span>
                      </>
                    ) : (
                      <span aria-hidden="true" className="text-lg text-muted">
                        ＋
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {cells.length === 0 && <p className="text-sm text-muted">区画がありません。</p>}
      </div>

      {changed && (
        <div>
          <button
            type="button"
            onClick={() => {
              setBrush(null);
              setPicked(null);
              onReset();
            }}
            className="min-h-11 rounded-lg border border-line bg-white px-3 text-sm"
          >
            置き場所をもとに戻す
          </button>
        </div>
      )}
    </fieldset>
  );
}

// 1 行の区画の数ごとの列の数（Tailwind は、書いてある名前だけを使うので、一覧にしておく）
const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
};

// 壁、段（上から）、床の順に、1 行ずつにまとめる
function groupRows(cells: readonly Cell[]): { title: string; cells: Cell[] }[] {
  const rows: { title: string; cells: Cell[] }[] = [];
  for (const cell of cells) {
    const title = cell.zone === "wall" ? "壁" : cell.zone === "floor" ? "床" : `${cell.tier} 段目`;
    const last = rows[rows.length - 1];
    if (last && last.title === title) last.cells.push(cell);
    else rows.push({ title, cells: [cell] });
  }
  return rows;
}
