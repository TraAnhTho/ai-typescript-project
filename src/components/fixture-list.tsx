import { FixtureMini } from "@/components/fixture-mini";
import { RowActions } from "@/components/row-actions";
import { Card } from "@/components/ui/card";
import { fixtureKindLabel } from "@/lib/catalog";
import type { FixtureRow } from "@/lib/fixtures";

// 陳列場所の一覧。1 件ずつのカード: 小さな絵、名前、種類、段と区画の数、メモ
export function FixtureList({ fixtures }: { fixtures: FixtureRow[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {fixtures.map((f) => (
        <li key={f.id}>
          <Card flush className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-4">
              <FixtureMini
                kind={f.kind}
                tiers={f.tiers}
                slotsPerTier={f.slotsPerTier}
                wallSlots={f.wallSlots}
                floorSlots={f.floorSlots}
                className="h-20 w-24 shrink-0 rounded-lg bg-sage/20"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="font-semibold break-words">{f.name}</h2>
                  <span className="inline-flex items-center rounded-full border border-terracotta px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-terracotta">
                    {fixtureKindLabel(f.kind)}
                  </span>
                </div>
                <p className="mt-1 text-sm">
                  {f.tiers} 段 × 1 段に {f.slotsPerTier} 区画
                </p>
                <p className="text-sm text-muted">
                  壁の区画 {f.wallSlots}・床の区画 {f.floorSlots}
                </p>
                {f.note && <p className="mt-1 text-xs break-words text-muted">{f.note}</p>}
              </div>
            </div>
            <RowActions target="fixture" item={f} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
