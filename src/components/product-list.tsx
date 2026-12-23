import { ColorDot, ProductTile } from "@/components/product-illustration";
import { RowActions } from "@/components/row-actions";
import { Card } from "@/components/ui/card";
import { colorLabel, productKindLabel, seasonLabel } from "@/lib/catalog";
import type { ProductRow } from "@/lib/products";

function KindTag({ kind }: { kind: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-terracotta px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-terracotta">
      {productKindLabel(kind)}
    </span>
  );
}

function ColorCell({ color }: { color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <ColorDot color={color} />
      {colorLabel(color)}
    </span>
  );
}

// 商品の一覧。パソコンでは表、360px では 1 件ずつのカードになる（同じ並びのまま、見た目だけ変わる）。
export function ProductList({ products }: { products: ProductRow[] }) {
  return (
    <Card flush className="overflow-hidden">
      <table className="block w-full sm:table sm:border-collapse">
        <thead className="sr-only sm:not-sr-only sm:table-header-group">
          <tr className="border-b border-line text-left text-xs text-muted sm:table-row">
            <th scope="col" className="px-4 py-2.5 font-semibold">
              イラスト
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              商品名
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              種類
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              色
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              季節
            </th>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              操作
            </th>
          </tr>
        </thead>
        <tbody className="block sm:table-row-group">
          {products.map((p) => (
            <tr
              key={p.id}
              className="grid grid-cols-[3.5rem_1fr] items-center gap-x-3 gap-y-1.5 border-b border-line/70 px-4 py-3 last:border-b-0 odd:bg-card even:bg-card-alt sm:table-row sm:px-0 sm:py-0"
            >
              <td className="row-span-5 self-start sm:table-cell sm:px-4 sm:py-2.5">
                <ProductTile
                  kind={p.kind}
                  color={p.color}
                  illustrationNo={p.illustrationNo}
                  title={`${p.name}のイラスト`}
                />
              </td>
              <td className="col-start-2 min-w-0 sm:table-cell sm:px-4 sm:py-2.5">
                <p className="font-semibold break-words">{p.name}</p>
                {p.note && <p className="line-clamp-1 text-xs break-words text-muted">{p.note}</p>}
              </td>
              <td className="col-start-2 sm:table-cell sm:px-4 sm:py-2.5">
                <KindTag kind={p.kind} />
              </td>
              <td className="col-start-2 sm:table-cell sm:px-4 sm:py-2.5">
                <ColorCell color={p.color} />
              </td>
              <td className="col-start-2 text-sm sm:table-cell sm:px-4 sm:py-2.5">
                {seasonLabel(p.season)}
              </td>
              <td className="col-start-2 pt-1 sm:table-cell sm:px-4 sm:py-2.5 sm:align-top">
                <RowActions target="product" item={p} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
