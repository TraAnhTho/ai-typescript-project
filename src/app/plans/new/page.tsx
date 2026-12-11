import { PlanGenerator } from "@/components/plan-generator";
import { PageHeader } from "@/components/ui/page-header";
import { listFixtures } from "@/lib/fixtures";
import { listProducts } from "@/lib/products";
import { requireUser } from "@/lib/session";

export default async function NewPlanPage() {
  const user = await requireUser();
  const [products, fixtures] = await Promise.all([listProducts(user.id), listFixtures(user.id)]);

  return (
    <>
      <PageHeader title="陳列計画の作成" />
      <PlanGenerator
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          kind: p.kind,
          color: p.color,
          illustrationNo: p.illustrationNo,
        }))}
        fixtures={fixtures.map((f) => ({
          id: f.id,
          name: f.name,
          kind: f.kind,
          tiers: f.tiers,
          slotsPerTier: f.slotsPerTier,
          wallSlots: f.wallSlots,
          floorSlots: f.floorSlots,
        }))}
      />
    </>
  );
}
