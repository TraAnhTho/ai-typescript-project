import { FixturePreview, toPreviewItems, type PreviewProduct } from "@/components/fixture-preview";
import { ColorList, DecorationList } from "@/components/plan-parts";
import { ProductIllustration } from "@/components/product-illustration";
import { Card } from "@/components/ui/card";
import {
  fixtureKindLabel,
  NO_MAIN_PRODUCT_MESSAGE,
  PREVIEW_NOTICE,
  productKindLabel,
} from "@/lib/catalog";
import type { DisplayPlanView } from "@/lib/display-plans";
import { formatDateTime } from "@/lib/format";
import { resolveMainProduct } from "@/lib/plan-display";
import { themeKindOf } from "@/lib/theme-scenes";

// 保存した陳列計画の詳細（見るだけ。直す・消すはあとのタスク）。
// 置き場所の商品が見つからないとき（消された）は、その区画は空として出す。
export function PlanDetail({
  plan,
  products,
}: {
  plan: DisplayPlanView;
  products: readonly PreviewProduct[];
}) {
  const themeKind = themeKindOf(plan.theme);
  const main = resolveMainProduct(plan.mainProductId, plan.placements, products);

  return (
    <div className="flex flex-col gap-4">
      <Card flush className="p-2">
        <div className="overflow-hidden rounded-lg border border-line">
          <FixturePreview
            kind={plan.fixture.kind}
            tiers={plan.fixture.tiers}
            slotsPerTier={plan.fixture.slotsPerTier}
            wallSlots={plan.fixture.wallSlots}
            floorSlots={plan.fixture.floorSlots}
            items={toPreviewItems(plan.placements, products)}
            colors={plan.colors}
            decorations={plan.decorations}
            christmas={themeKind === "christmas"}
            valentine={themeKind === "valentine"}
            mainProductId={plan.mainProductId}
            label={`${plan.title}のプレビュー（参考表示）`}
          />
        </div>
        <p className="mt-2 px-1 text-xs text-muted">{PREVIEW_NOTICE}</p>
        {main && <p className="mt-1 px-1 text-xs text-muted">★ は、この計画の一番の主役です。</p>}
      </Card>

      <Card>
        <dl className="flex flex-col gap-4 text-sm">
          <Item label="テーマ">{plan.theme}</Item>
          <Item label="陳列場所">
            {plan.fixture.name}（{fixtureKindLabel(plan.fixture.kind)}）
          </Item>
          <Item label="保存した日時">{formatDateTime(plan.createdAt)}</Item>
          <Item label="メモ">{plan.note ?? "なし"}</Item>
          <Item label="案の名前">{plan.conceptName}</Item>
          <Item label="配色">
            <ColorList colors={plan.colors} />
          </Item>
          <Item label="主役の商品">
            {main ? (
              <span className="flex items-center gap-2">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-sage/25">
                  <ProductIllustration
                    kind={main.kind}
                    color={main.color}
                    illustrationNo={main.illustrationNo}
                    size={36}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{main.name}</span>
                  <span className="block text-xs text-muted">{productKindLabel(main.kind)}</span>
                </span>
              </span>
            ) : (
              NO_MAIN_PRODUCT_MESSAGE
            )}
          </Item>
          <Item label="飾り">
            <DecorationList theme={plan.theme} sceneIndex={0} decorations={plan.decorations} />
          </Item>
          <Item label="理由">{plan.reason}</Item>
        </dl>
      </Card>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1 break-words">{children}</dd>
    </div>
  );
}
