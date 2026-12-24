"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { z } from "zod";
import type { PreviewProduct } from "@/components/fixture-preview";
import { PlanCard, type PlanFixture } from "@/components/plan-card";
import { PlanSaveBox } from "@/components/plan-save-box";
import { ColorDot, ProductPhoto } from "@/components/product-illustration";
import { useUnsavedGuard } from "@/components/unsaved-guard";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorText } from "@/components/ui/error-text";
import { Field, FieldGroup, inputClass } from "@/components/ui/field";
import {
  COLOR_KEYS,
  COLORS,
  DISPLAY_REQUEST_MAX,
  FEATURED_REQUIRED_MESSAGE,
  fixtureKindLabel,
  GENERATE_CLIENT_TIMEOUT_MS,
  GENERATE_FAILURE_MESSAGE,
  GENERATE_NEEDS_DATA_MESSAGE,
  GENERATE_SLOW_MESSAGE,
  GENERATE_SLOW_NOTICE_MS,
  GENERATE_TIMEOUT_MESSAGE,
  MAX_FEATURED,
  MAX_PLAN_COLORS,
  PLAN_COUNT,
  PLAN_INVALID_MESSAGE,
  PREVIEW_NOTICE,
  productKindLabel,
  SEASON_KEYS,
  SEASONS,
  THEME_MAX,
  type ColorKey,
  type SeasonKey,
} from "@/lib/catalog";
import { occupiedSlots, planSchema, repeatsOccupiedSlots, type Plan } from "@/lib/plan";
import { postJson } from "@/lib/post-json";
import {
  countChars,
  generatePlansInputSchema,
  planTitleNoteSchema,
  toFieldErrors,
  type FieldErrors,
  type Regeneration,
} from "@/lib/validation";

export type GeneratorFixture = PlanFixture & { id: number };

type Result = {
  plans: Plan[];
  fixture: GeneratorFixture;
  featuredIds: number[];
  theme: string;
  season: SeasonKey;
  repeatedLayout: boolean;
};

const REGENERATION_DIRECTIONS = ["left", "right", "center"] as const;

const generateResponseSchema = z.object({ plans: z.array(planSchema).length(PLAN_COUNT) });
const inputErrorSchema = z.object({ error: z.literal(GENERATE_NEEDS_DATA_MESSAGE) });
const savedResponseSchema = z.object({ plan: z.object({ id: z.number().int().positive() }) });

const chip =
  "inline-flex min-h-11 min-w-14 items-center justify-center rounded-full border border-line bg-white px-4 text-sm text-ink peer-checked:border-primary peer-checked:bg-primary peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:opacity-50";

// 陳列計画の作成: 3 案を作って並べ、選んだ 1 案だけを保存する。
// 3 案は、この部品の中（メモリ）だけに持つ。保存するまで、サーバーには送らない。
export function PlanGenerator({
  products,
  fixtures,
}: {
  products: PreviewProduct[];
  fixtures: GeneratorFixture[];
}) {
  const missingData = products.length === 0 || fixtures.length === 0;

  const [theme, setTheme] = useState("");
  const [fixtureId, setFixtureId] = useState(fixtures[0] ? String(fixtures[0].id) : "");
  const [season, setSeason] = useState<SeasonKey>("all");
  const [mode, setMode] = useState<"auto" | "pick">("auto");
  const [picked, setPicked] = useState<ColorKey[]>([]);
  const [featuredIds, setFeaturedIds] = useState<number[]>([]);
  const [displayRequest, setDisplayRequest] = useState("");
  const [activePlan, setActivePlan] = useState(0);
  const studioId = useId();
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  // 保存（選んだ 1 案）
  const router = useRouter();
  const { setDirty } = useUnsavedGuard();
  const [choosing, setChoosing] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [saveErrors, setSaveErrors] = useState<FieldErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // 何回押しても AI を呼ぶのは 1 回。state は次の描画まで変わらないので、ref でも守る。
  const busyRef = useRef(false);
  const lastGeneration = useRef<{
    input: string;
    nextDirection: number;
    runs: Regeneration["previousRuns"];
  } | null>(null);
  const saveBusyRef = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  // 3 案が出ていて、まだ保存していないあいだだけ、移動の確認を働かせる
  const unsaved = result !== null && !saved;
  useEffect(() => {
    setDirty(unsaved);
    return () => setDirty(false);
  }, [unsaved, setDirty]);

  function togglePicked(color: ColorKey) {
    setPicked((current) =>
      current.includes(color)
        ? current.filter((c) => c !== color)
        : current.length < MAX_PLAN_COLORS
          ? [...current, color]
          : current,
    );
  }

  function toggleFeatured(id: number) {
    setFeaturedIds((current) => {
      if (current.includes(id)) return current.filter((selected) => selected !== id);
      return current.length < MAX_FEATURED ? [...current, id] : current;
    });
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number, count: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (index + 1) % count;
        break;
      case "ArrowLeft":
        next = (index + count - 1) % count;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setActivePlan(next);
    tabsRef.current[next]?.focus();
  }

  async function generate() {
    if (busyRef.current || missingData) return;

    const parsed = generatePlansInputSchema.safeParse({
      theme,
      fixtureId: Number(fixtureId),
      season,
      colorPreference: mode === "auto" ? { mode: "auto" } : { mode: "pick", colors: picked },
      featuredProductIds: featuredIds,
      displayRequest,
    });
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }

    const input = JSON.stringify(parsed.data);
    const previous = lastGeneration.current?.input === input ? lastGeneration.current : null;
    const regeneration: Regeneration | undefined = previous
      ? {
          direction: REGENERATION_DIRECTIONS[previous.nextDirection],
          previousRuns: previous.runs,
        }
      : undefined;

    busyRef.current = true;
    setErrors({});
    setPending(true);
    setSlow(false);
    setFailure(null);
    setResult(null);
    setChoosing(null);
    setSaved(false);
    setSaving(false);
    saveBusyRef.current = false;
    setTitle("");
    setNote("");
    setSaveErrors({});
    setSaveError(null);

    const controller = new AbortController();
    let timedOut = false;
    const slowTimer = setTimeout(() => setSlow(true), GENERATE_SLOW_NOTICE_MS);
    const abortTimer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, GENERATE_CLIENT_TIMEOUT_MS);
    stopRef.current = () => {
      clearTimeout(slowTimer);
      clearTimeout(abortTimer);
      controller.abort();
    };

    try {
      const response = await fetch("/api/plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, regeneration }),
        signal: controller.signal,
      });
      if (timedOut || response.status === 504) {
        setFailure(GENERATE_TIMEOUT_MESSAGE);
        return;
      }
      if (!response.ok) {
        if (response.status === 400) {
          const body: unknown = await response.json().catch(() => null);
          setFailure(
            timedOut
              ? GENERATE_TIMEOUT_MESSAGE
              : inputErrorSchema.safeParse(body).success
                ? GENERATE_NEEDS_DATA_MESSAGE
                : "入力を確かめてください。",
          );
        } else if (response.status === 401) {
          setFailure("ログインしてください。");
        } else if (response.status === 404) {
          setFailure("見つかりません。");
        } else {
          setFailure(GENERATE_FAILURE_MESSAGE);
        }
        return;
      }

      const body: unknown = await response.json();
      const data = generateResponseSchema.safeParse(body);
      const fixture = fixtures.find((f) => f.id === parsed.data.fixtureId);
      if (timedOut) {
        setFailure(GENERATE_TIMEOUT_MESSAGE);
      } else if (data.success && fixture) {
        lastGeneration.current = {
          input,
          nextDirection: previous
            ? (previous.nextDirection + 1) % REGENERATION_DIRECTIONS.length
            : 0,
          runs: [
            ...(previous?.runs ?? []),
            data.data.plans.map((plan) => ({
              slots: occupiedSlots(plan),
              decorations: plan.decorations,
            })),
          ].slice(-2),
        };
        setActivePlan(0);
        setResult({
          plans: data.data.plans,
          repeatedLayout:
            previous !== null &&
            data.data.plans.every((plan) =>
              repeatsOccupiedSlots(
                plan,
                previous.runs.flat().map((old) => old.slots),
              ),
            ),
          fixture,
          featuredIds: parsed.data.featuredProductIds,
          theme: parsed.data.theme,
          season: parsed.data.season,
        });
      } else {
        setFailure(GENERATE_FAILURE_MESSAGE);
      }
    } catch {
      setFailure(timedOut ? GENERATE_TIMEOUT_MESSAGE : GENERATE_FAILURE_MESSAGE);
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(abortTimer);
      stopRef.current = null;
      busyRef.current = false;
      setPending(false);
      setSlow(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void generate();
  }

  // 選んだ 1 案だけを送る（選ばなかった 2 案は送らない）。何回押しても送るのは 1 回。
  async function save() {
    if (saveBusyRef.current || saved || !result || choosing === null) return;

    const parsed = planTitleNoteSchema.safeParse({ title, note });
    if (!parsed.success) {
      setSaveErrors(toFieldErrors(parsed.error));
      setSaveError(null);
      return;
    }

    saveBusyRef.current = true;
    setSaveErrors({});
    setSaveError(null);
    setSaving(true);

    const response = await postJson("/api/plans", {
      fixtureId: result.fixture.id,
      theme: result.theme,
      season: result.season,
      title: parsed.data.title,
      ...(parsed.data.note ? { note: parsed.data.note } : {}),
      plan: result.plans[choosing],
    });

    if (response.ok) {
      // 保存できた。移るまでボタンは押せないままにして、確認も出さない。
      const created = savedResponseSchema.safeParse(response.data);
      setSaved(true);
      router.push(created.success ? `/plans/${created.data.plan.id}` : "/plans");
      return;
    }

    const fieldErrors = response.fieldErrors ?? {};
    setSaveErrors(fieldErrors);
    setSaveError(
      fieldErrors.title || fieldErrors.note
        ? null
        : fieldErrors.plan
          ? PLAN_INVALID_MESSAGE
          : response.error,
    );
    saveBusyRef.current = false;
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-6">
      {missingData && (
        <Card className="flex flex-col gap-3">
          <p role="status" className="text-base font-semibold">
            {GENERATE_NEEDS_DATA_MESSAGE}
          </p>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/products" className="w-full sm:w-auto">
              商品の一覧
            </LinkButton>
            <LinkButton href="/fixtures" className="w-full sm:w-auto">
              陳列場所の一覧
            </LinkButton>
          </div>
        </Card>
      )}

      <Card>
        <form onSubmit={onSubmit} noValidate>
          <fieldset
            disabled={pending || missingData}
            className="grid min-w-0 gap-x-4 gap-y-5 sm:grid-cols-2"
          >
            <Field
              label="テーマ"
              htmlFor="plan-theme"
              required
              counter={`${countChars(theme)}/${THEME_MAX}`}
              hint="例: クリスマス"
              error={errors.theme}
            >
              <input
                id="plan-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                aria-invalid={!!errors.theme}
                aria-describedby={errors.theme ? "plan-theme-error" : undefined}
                autoComplete="off"
                className={inputClass}
              />
            </Field>

            <Field label="陳列場所" htmlFor="plan-fixture" required error={errors.fixtureId}>
              <select
                id="plan-fixture"
                value={fixtureId}
                onChange={(e) => setFixtureId(e.target.value)}
                aria-invalid={!!errors.fixtureId}
                aria-describedby={errors.fixtureId ? "plan-fixture-error" : undefined}
                className={inputClass}
              >
                {fixtures.length === 0 && <option value="">登録がありません</option>}
                {fixtures.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}（{fixtureKindLabel(f.kind)}）
                  </option>
                ))}
              </select>
            </Field>

            <FieldGroup legend="季節" required error={errors.season} errorId="plan-season-error">
              <div className="flex flex-wrap gap-2">
                {SEASON_KEYS.map((key) => (
                  <label key={key} className="cursor-pointer">
                    <input
                      type="radio"
                      name="plan-season"
                      value={key}
                      checked={season === key}
                      onChange={() => setSeason(key)}
                      className="peer sr-only"
                    />
                    <span className={chip}>{SEASONS[key].label}</span>
                  </label>
                ))}
              </div>
            </FieldGroup>

            <FieldGroup legend="希望の配色" required errorId="plan-color-mode-error">
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    name="plan-color-mode"
                    value="auto"
                    checked={mode === "auto"}
                    onChange={() => setMode("auto")}
                    className="peer sr-only"
                  />
                  <span className={chip}>おまかせ</span>
                </label>
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    name="plan-color-mode"
                    value="pick"
                    checked={mode === "pick"}
                    onChange={() => setMode("pick")}
                    className="peer sr-only"
                  />
                  <span className={chip}>色を選ぶ</span>
                </label>
              </div>
            </FieldGroup>

            {mode === "pick" && (
              <div className="sm:col-span-2">
                <FieldGroup
                  legend={`色（1〜${MAX_PLAN_COLORS} 色）`}
                  error={errors.colorPreference}
                  errorId="plan-colors-error"
                >
                  <div className="grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-6">
                    {COLOR_KEYS.map((key) => {
                      const checked = picked.includes(key);
                      return (
                        <label
                          key={key}
                          className="flex min-h-11 cursor-pointer flex-col items-center gap-1 rounded-lg p-1"
                        >
                          <input
                            type="checkbox"
                            name="plan-colors"
                            value={key}
                            checked={checked}
                            disabled={!checked && picked.length >= MAX_PLAN_COLORS}
                            onChange={() => togglePicked(key)}
                            className="peer sr-only"
                          />
                          <span className="rounded-full p-1 ring-2 ring-transparent peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:opacity-40">
                            <ColorDot color={key} size={28} />
                          </span>
                          <span className="text-center text-[11px] leading-tight text-muted peer-checked:font-bold peer-checked:text-ink">
                            {COLORS[key].label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </FieldGroup>
              </div>
            )}

            <div className="min-w-0 sm:col-span-2">
              <FieldGroup
                legend="主役にする商品（1〜2 件）"
                required
                error={errors.featuredProductIds}
                errorId="plan-featured-error"
              >
                <p id="plan-featured-hint" className="text-xs text-muted">
                  {featuredIds.length === 0
                    ? FEATURED_REQUIRED_MESSAGE
                    : `${featuredIds.length} 件選んでいます。`}
                </p>
                <div
                  className="grid max-h-60 gap-2 overflow-y-auto p-1 sm:grid-cols-2"
                  aria-describedby="plan-featured-hint"
                >
                  {products.map((product) => {
                    const checked = featuredIds.includes(product.id);
                    return (
                      <label key={product.id} className="min-w-0">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          name="featuredProductIds"
                          checked={checked}
                          disabled={!checked && featuredIds.length >= MAX_FEATURED}
                          onChange={() => toggleFeatured(product.id)}
                        />
                        <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white p-2 text-sm peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:cursor-default peer-disabled:opacity-50">
                          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sage/25">
                            <ProductPhoto
                              kind={product.kind}
                              color={product.color}
                              illustrationNo={product.illustrationNo}
                              size={28}
                            />
                          </span>
                          <span className="min-w-0 break-words">
                            <span className="block font-semibold">{product.name}</span>
                            <span className="block text-xs text-muted">
                              {productKindLabel(product.kind)}
                            </span>
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </FieldGroup>
            </div>

            <div className="min-w-0 sm:col-span-2">
              <Field
                label="陳列の希望"
                htmlFor="plan-request"
                counter={`${countChars(displayRequest)}/${DISPLAY_REQUEST_MAX}`}
                hint="書かなくてもかまいません。例: キャンドルとチョコを中央に置き、ピンクの飾りを使ってください"
                error={errors.displayRequest}
              >
                <textarea
                  id="plan-request"
                  value={displayRequest}
                  onChange={(e) => setDisplayRequest(e.target.value)}
                  rows={3}
                  aria-invalid={!!errors.displayRequest}
                  aria-describedby={errors.displayRequest ? "plan-request-error" : undefined}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex sm:col-span-2 sm:justify-end">
              <Button
                type="submit"
                variant="ai"
                disabled={pending || missingData || featuredIds.length === 0}
                className="w-full sm:w-auto"
              >
                {pending ? "作成中…" : "AI で 3 案を作る"}
              </Button>
            </div>
          </fieldset>
        </form>
      </Card>

      <div aria-live="polite" className="flex flex-col gap-4">
        {pending && slow && (
          <p role="status" className="rounded-lg bg-card-alt px-3 py-2 text-sm text-ink">
            {GENERATE_SLOW_MESSAGE}
          </p>
        )}

        {failure && (
          <div className="flex flex-col items-start gap-3">
            <ErrorText>{failure}</ErrorText>
            <Button variant="ai" onClick={() => void generate()} className="w-full sm:w-auto">
              もう一度作る
            </Button>
          </div>
        )}

        {result && (
          <section
            aria-label="陳列案の 3 案"
            className="flex flex-col gap-3 md:relative md:left-1/2 md:w-[min(calc(100vw-4rem),var(--container-5xl))] md:-translate-x-1/2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted sm:flex-1">{PREVIEW_NOTICE}</p>
              <Button variant="secondary" onClick={() => void generate()}>
                別の3案を作る
              </Button>
            </div>
            {result.repeatedLayout && (
              <p className="text-sm text-muted">
                最近の案と同じ区画を使った案がそろいました。配色や飾りも見比べてください。
              </p>
            )}
            <div role="tablist" aria-label="陳列案" className="flex flex-wrap gap-2">
              {result.plans.map((_, i) => (
                <button
                  key={i}
                  ref={(element) => {
                    tabsRef.current[i] = element;
                  }}
                  id={`${studioId}-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-controls={`${studioId}-plan-${i}`}
                  aria-selected={i === activePlan}
                  tabIndex={i === activePlan ? 0 : -1}
                  onClick={() => setActivePlan(i)}
                  onKeyDown={(event) => onTabKey(event, i, result.plans.length)}
                  className="min-h-11 rounded-t-lg border border-line bg-card-alt px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-selected:border-primary aria-selected:bg-primary aria-selected:text-white"
                >
                  案 {i + 1}
                </button>
              ))}
            </div>
            {result.plans.map((plan, i) => (
              <div
                key={i}
                role="tabpanel"
                id={`${studioId}-plan-${i}`}
                aria-labelledby={`${studioId}-tab-${i}`}
                hidden={i !== activePlan}
                tabIndex={i === activePlan ? 0 : -1}
              >
                {i === activePlan && (
                  <PlanCard
                    index={i}
                    theme={result.theme}
                    plan={plan}
                    fixture={result.fixture}
                    products={products}
                    featuredIds={result.featuredIds}
                    footer={
                      <PlanSaveBox
                        open={choosing === i}
                        onOpen={() => setChoosing(i)}
                        title={title}
                        note={note}
                        onTitleChange={setTitle}
                        onNoteChange={setNote}
                        errors={saveErrors}
                        formError={saveError}
                        saving={saving}
                        onSave={() => void save()}
                      />
                    }
                  />
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
