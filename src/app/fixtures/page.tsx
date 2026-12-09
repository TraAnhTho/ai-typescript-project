import { CreateButton } from "@/components/create-button";
import { EmptyState } from "@/components/empty-state";
import { FixtureList } from "@/components/fixture-list";
import { FixtureMini } from "@/components/fixture-mini";
import { PageHeader } from "@/components/ui/page-header";
import { listFixtures } from "@/lib/fixtures";
import { requireUser } from "@/lib/session";

export default async function FixturesPage() {
  const user = await requireUser();
  const fixtures = await listFixtures(user.id);

  return (
    <>
      <PageHeader
        title="陳列場所一覧"
        actions={fixtures.length > 0 ? <CreateButton target="fixture" /> : undefined}
      />
      {fixtures.length === 0 ? (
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
          message="まだ陳列場所がありません。最初の陳列場所を登録しましょう。"
        >
          <CreateButton target="fixture" />
        </EmptyState>
      ) : (
        <FixtureList fixtures={fixtures} />
      )}
    </>
  );
}
