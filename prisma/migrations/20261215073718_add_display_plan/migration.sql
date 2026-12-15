-- CreateTable
CREATE TABLE "display_plan" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "fixtureId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "theme" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "conceptName" TEXT NOT NULL,
    "colors" JSONB NOT NULL,
    "mainProductId" INTEGER NOT NULL,
    "placements" JSONB NOT NULL,
    "decorations" JSONB NOT NULL DEFAULT '[]',
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "display_plan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "display_plan_userId_createdAt_idx" ON "display_plan"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "display_plan" ADD CONSTRAINT "display_plan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "display_plan" ADD CONSTRAINT "display_plan_fixtureId_fkey" FOREIGN KEY ("fixtureId") REFERENCES "fixture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
