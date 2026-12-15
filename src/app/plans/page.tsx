import { EmptyState } from "@/components/empty-state";
import { FixtureMini } from "@/components/fixture-mini";
import { PlanList } from "@/components/plan-list";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { listDisplayPlans } from "@/lib/display-plans";
import { listProducts } from "@/lib/products";
import { requireUser } from "@/lib/session";

export default async function PlansPage() {
  const user = await requireUser();
  const [plans, products] = await Promise.all([listDisplayPlans(user.id), listProducts(user.id)]);

  return (
    <>
      <PageHeader
        title="陳列計画"
        actions={
          plans.length > 0 ? (
            <LinkButton href="/plans/new" variant="primary" className="min-h-12 w-full sm:w-auto">
              新しい陳列計画を作る
            </LinkButton>
          ) : undefined
        }
      />
      {plans.length === 0 ? (
        <EmptyState
          illustration={
            <FixtureMini
              kind="shelf"
              tiers={2}
              slotsPerTier={3}
              wallSlots={0}
              floorSlots={0}
              className="h-16 w-20"
            />
          }
          message="まだ陳列計画がありません。"
        >
          <LinkButton
            href="/plans/new"
            variant="primary"
            className="min-h-12 w-full px-6 sm:w-auto"
          >
            新しい陳列計画を作る
          </LinkButton>
        </EmptyState>
      ) : (
        <PlanList plans={plans} products={products} />
      )}
    </>
  );
}
