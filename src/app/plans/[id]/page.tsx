import { notFound } from "next/navigation";
import { PlanDetail } from "@/components/plan-detail";
import { PageHeader } from "@/components/ui/page-header";
import { findDisplayPlan } from "@/lib/display-plans";
import { listProducts } from "@/lib/products";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/validation";

// ほかの人の陳列計画、ない番号、数字でない番号は、どれも「見つかりません」
export default async function PlanDetailPage({ params }: PageProps<"/plans/[id]">) {
  const user = await requireUser();
  const id = parseId((await params).id);
  if (id === null) notFound();

  const [plan, products] = await Promise.all([findDisplayPlan(user.id, id), listProducts(user.id)]);
  if (!plan) notFound();

  return (
    <>
      <PageHeader title={plan.title} back={{ href: "/plans", label: "陳列計画の一覧" }} />
      <PlanDetail plan={plan} products={products} />
    </>
  );
}
