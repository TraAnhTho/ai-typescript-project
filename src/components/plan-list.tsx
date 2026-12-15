import Link from "next/link";
import { FixturePreview, toPreviewItems, type PreviewProduct } from "@/components/fixture-preview";
import { Card } from "@/components/ui/card";
import type { DisplayPlanView } from "@/lib/display-plans";
import { formatDateTime } from "@/lib/format";
import { themeKindOf } from "@/lib/theme-scenes";

// 陳列計画の一覧。1 件ずつのカード: 小さなプレビュー、タイトル、テーマ、陳列場所の名前、保存した日時。
// 行のどこを押しても、詳細へ移る。
export function PlanList({
  plans,
  products,
}: {
  plans: readonly DisplayPlanView[];
  products: readonly PreviewProduct[];
}) {
  return (
    <ul className="flex flex-col gap-3">
      {plans.map((plan) => {
        const themeKind = themeKindOf(plan.theme);
        return (
          <li key={plan.id}>
            <Link
              href={`/plans/${plan.id}`}
              className="block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Card
                flush
                className="flex items-center gap-4 p-4 transition-colors hover:bg-card-alt"
              >
                <div className="w-28 shrink-0 overflow-hidden rounded-lg border border-line sm:w-40">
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
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold break-words">{plan.title}</h2>
                  <p className="mt-1 text-sm break-words">テーマ: {plan.theme}</p>
                  <p className="text-sm break-words text-muted">陳列場所: {plan.fixture.name}</p>
                  <p className="text-xs text-muted">{formatDateTime(plan.createdAt)}</p>
                </div>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
