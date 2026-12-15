import { FixturePreview, toPreviewItems, type PreviewProduct } from "@/components/fixture-preview";
import { ColorDot, ProductIllustration } from "@/components/product-illustration";
import { Card } from "@/components/ui/card";
import { colorLabel, decorationLabel, productKindLabel } from "@/lib/catalog";
import type { FixtureShape, Plan } from "@/lib/plan";
import { themeKindOf, themeMotif } from "@/lib/theme-scenes";

export type PlanFixture = FixtureShape & { kind: string; name: string };

// 陳列案 1 つのカード: 案の名前、プレビュー、配色、主役の商品、理由。
// 陳列計画の作成で使う。あとの詳細・一覧でも、プレビューと同じ部品を使う。
export function PlanCard({
  index,
  theme,
  plan,
  fixture,
  products,
  featuredIds,
}: {
  index: number;
  theme: string;
  plan: Plan;
  fixture: PlanFixture;
  products: readonly PreviewProduct[];
  featuredIds: readonly number[];
}) {
  const items = toPreviewItems(plan.placements, products);
  const featured = featuredIds.flatMap((id) => products.filter((p) => p.id === id));
  const themeKind = themeKindOf(theme);
  const seasonalMotif = themeMotif(theme, index);

  return (
    <div className="grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card flush className="p-2">
        <div className="overflow-hidden rounded-lg border border-line">
          <FixturePreview
            kind={fixture.kind}
            tiers={fixture.tiers}
            slotsPerTier={fixture.slotsPerTier}
            wallSlots={fixture.wallSlots}
            floorSlots={fixture.floorSlots}
            items={items}
            colors={plan.colors}
            decorations={plan.decorations}
            sceneIndex={index}
            christmas={themeKind === "christmas"}
            valentine={themeKind === "valentine"}
            mainProductId={plan.mainProductId}
            featuredIds={featuredIds}
            label={`案 ${index + 1} のプレビュー（参考表示）`}
          />
        </div>
        {featuredIds.length > 0 && (
          <p className="mt-2 px-1 text-xs text-muted">
            やわらかい光は、選んだ主役の商品です。★ は、その案の一番の主役です。
          </p>
        )}
      </Card>

      <Card className="flex min-w-0 flex-col gap-4">
        <div>
          <p className="text-sm font-bold text-primary">案 {index + 1}</p>
          <h2 className="font-serif text-lg font-bold break-words">{plan.conceptName}</h2>
        </div>

        <dl className="flex flex-col gap-3 text-sm">
          <div>
            <dt className="text-xs font-semibold text-muted">配色</dt>
            <dd>
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {plan.colors.map((color) => (
                  <li key={color} className="flex items-center gap-1">
                    <ColorDot color={color} size={18} />
                    <span>{colorLabel(color)}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">主役の商品</dt>
            <dd className="mt-1">
              <ul className="flex flex-col gap-2">
                {featured.map((product) => (
                  <li key={product.id} className="flex items-center gap-2">
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-sage/25">
                      <ProductIllustration
                        kind={product.kind}
                        color={product.color}
                        illustrationNo={product.illustrationNo}
                        size={36}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold break-words">{product.name}</span>
                      <span className="block text-xs text-muted">
                        {productKindLabel(product.kind)}
                      </span>
                      {product.id === plan.mainProductId && (
                        <span className="mt-1 inline-block rounded-full bg-honey/25 px-2 py-0.5 text-xs font-semibold text-ink">
                          一番の主役
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">飾り</dt>
            <dd className="mt-1">
              {seasonalMotif || plan.decorations.length > 0 ? (
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {seasonalMotif && <li className="w-full">{seasonalMotif}</li>}
                  {plan.decorations.map((key) => (
                    <li key={key}>{decorationLabel(key)}</li>
                  ))}
                </ul>
              ) : (
                "なし"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">理由</dt>
            <dd className="mt-1 break-words">{plan.reason}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
