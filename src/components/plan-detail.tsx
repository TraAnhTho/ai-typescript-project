"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { FixturePreview, toPreviewItems, type PreviewProduct } from "@/components/fixture-preview";
import { ColorList, DecorationList } from "@/components/plan-parts";
import { LayoutEditor } from "@/components/layout-editor";
import { ProductPhoto } from "@/components/product-illustration";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorText } from "@/components/ui/error-text";
import { Field, inputClass } from "@/components/ui/field";
import {
  fixtureKindLabel,
  NO_MAIN_PRODUCT_MESSAGE,
  PLAN_NOTE_MAX,
  PLAN_TITLE_MAX,
  PREVIEW_NOTICE,
  productKindLabel,
} from "@/lib/catalog";
import type { DisplayPlanView } from "@/lib/display-plans";
import { formatDateTime } from "@/lib/format";
import { resolveMainProduct } from "@/lib/plan-display";
import { cellsOf, toPlacements, toSelection } from "@/lib/plan-edit";
import { patchJson } from "@/lib/post-json";
import { themeKindOf } from "@/lib/theme-scenes";
import { countChars, planTitleNoteSchema, toFieldErrors, type FieldErrors } from "@/lib/validation";

// 保存した陳列計画の詳細。タイトル、メモ、商品の置き場所を直して保存できる。消すこともできる。
// 直した内容は、「保存」を押すまで画面の中だけにある（離れたら残らない）。
// 置き場所の商品が見つからないとき（消された）は、その区画は空として出す。
// 置き場所は、区画をタップして直す（置く・消す・動かす）。商品そのものは変えない。
// 飾り、テーマ、陳列場所、配色、主役の商品、理由は、見るだけ。
export function PlanDetail({
  plan,
  products,
}: {
  plan: DisplayPlanView;
  products: readonly PreviewProduct[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(plan.title);
  const [note, setNote] = useState(plan.note ?? "");
  const [selection, setSelection] = useState(() => toSelection(plan.placements, products));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const cells = useMemo(() => cellsOf(plan.fixture), [plan.fixture]);
  const placements = useMemo(() => toPlacements(cells, selection), [cells, selection]);
  const themeKind = themeKindOf(plan.theme);
  const main = resolveMainProduct(plan.mainProductId, placements, products);

  const initialSelection = useMemo(
    () => toSelection(plan.placements, products),
    [plan.placements, products],
  );
  // 選べる商品は、この計画にもともと置いてあった商品（と主役）。全部なくなったときだけ、すべての商品から選ぶ。
  const palette = useMemo(() => {
    const ids = new Set(Object.values(initialSelection));
    const used = products.filter((p) => ids.has(p.id) || p.id === plan.mainProductId);
    return used.length > 0 ? used : products;
  }, [initialSelection, products, plan.mainProductId]);
  const changed =
    JSON.stringify(sortedEntries(selection)) !== JSON.stringify(sortedEntries(initialSelection));

  function changeSelection(next: Record<string, number>) {
    setSelection(next);
    setSavedNotice(false);
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const parsed = planTitleNoteSchema.safeParse({ title, note });
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setSavedNotice(false);
    setSaving(true);
    // 消された商品の番号は、toSelection で除いてあるので、送らない
    const response = await patchJson(`/api/plans/${plan.id}`, {
      title: parsed.data.title,
      note: parsed.data.note,
      placements,
    });
    setSaving(false);

    if (response.ok) {
      setSavedNotice(true);
      router.refresh();
      return;
    }
    const fieldErrors = response.fieldErrors ?? {};
    setErrors(fieldErrors);
    setFormError(
      fieldErrors.title || fieldErrors.note ? null : (fieldErrors.placements ?? response.error),
    );
  }

  async function remove() {
    const response = await fetch(`/api/plans/${plan.id}`, { method: "DELETE" });
    if (!response.ok) throw new Error(`DELETE failed: ${response.status}`);
    router.push("/plans");
    router.refresh();
  }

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
            items={toPreviewItems(placements, products)}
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
        <form
          onSubmit={onSubmit}
          noValidate
          aria-label="陳列計画を直す"
          className="flex flex-col gap-4"
        >
          <Field
            label="タイトル"
            htmlFor="plan-title"
            required
            counter={`${countChars(title)}/${PLAN_TITLE_MAX}`}
            error={errors.title}
          >
            <input
              id="plan-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSavedNotice(false);
              }}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "plan-title-error" : undefined}
              autoComplete="off"
              disabled={saving}
              className={inputClass}
            />
          </Field>
          <Field
            label="メモ"
            htmlFor="plan-note"
            counter={`${countChars(note)}/${PLAN_NOTE_MAX}`}
            error={errors.note}
          >
            <textarea
              id="plan-note"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setSavedNotice(false);
              }}
              rows={3}
              aria-invalid={!!errors.note}
              aria-describedby={errors.note ? "plan-note-error" : undefined}
              disabled={saving}
              className={inputClass}
            />
          </Field>

          <LayoutEditor
            cells={cells}
            selection={selection}
            palette={palette}
            products={products}
            disabled={saving}
            changed={changed}
            onChange={changeSelection}
            onReset={() => changeSelection(initialSelection)}
          />

          {formError && <ErrorText>{formError}</ErrorText>}
          {savedNotice && (
            <p role="status" className="text-sm font-semibold text-primary">
              保存しました。
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
            <Button type="submit" variant="primary" disabled={saving} className="w-full sm:w-auto">
              {saving ? "保存中…" : "保存"}
            </Button>
          </div>
        </form>
        <div className="mt-4 border-t border-line pt-4">
          <ConfirmDelete message="削除しますか？" onConfirm={remove} />
        </div>
      </Card>

      <Card>
        <dl className="flex flex-col gap-4 text-sm">
          <Item label="テーマ">{plan.theme}</Item>
          <Item label="陳列場所">
            {plan.fixture.name}（{fixtureKindLabel(plan.fixture.kind)}）
          </Item>
          <Item label="保存した日時">{formatDateTime(plan.createdAt)}</Item>
          <Item label="案の名前">{plan.conceptName}</Item>
          <Item label="配色">
            <ColorList colors={plan.colors} />
          </Item>
          <Item label="主役の商品">
            {main ? (
              <span className="flex items-center gap-2">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-sage/25">
                  <ProductPhoto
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

function sortedEntries(selection: Record<string, number>) {
  return Object.entries(selection).sort(([a], [b]) => a.localeCompare(b));
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1 break-words">{children}</dd>
    </div>
  );
}
