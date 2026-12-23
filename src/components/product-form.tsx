"use client";

import { useState, type FormEvent } from "react";
import { FormFooter } from "@/components/form-footer";
import { ModalBody } from "@/components/modal";
import { ColorDot, ProductTile } from "@/components/product-illustration";
import { Field, FieldGroup, inputClass } from "@/components/ui/field";
import {
  COLOR_KEYS,
  COLORS,
  PRODUCT_KIND_KEYS,
  PRODUCT_KINDS,
  PRODUCT_NAME_MAX,
  PRODUCT_NOTE_MAX,
  SEASON_KEYS,
  SEASONS,
  type ProductKind,
} from "@/lib/catalog";
import { patchJson, postJson } from "@/lib/post-json";
import { countChars, productInputSchema, toFieldErrors, type FieldErrors } from "@/lib/validation";

export type ProductFormValues = {
  name: string;
  kind: string;
  color: string;
  season: string;
  note: string;
};

const EMPTY: ProductFormValues = { name: "", kind: "", color: "", season: "", note: "" };

// 商品の登録フォーム。編集にも同じものを使う（id があれば、その商品を PATCH で直す）。
export function ProductForm({
  id,
  initial,
  onSaved,
  onCancel,
}: {
  id?: number;
  initial?: Partial<ProductFormValues>;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<ProductFormValues>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = productInputSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const result = await (id === undefined
      ? postJson("/api/products", parsed.data)
      : patchJson(`/api/products/${id}`, parsed.data));
    setPending(false);
    if (result.ok) {
      onSaved();
      return;
    }
    if (result.fieldErrors) setErrors(result.fieldErrors);
    setFormError(result.error);
  }

  const kind = PRODUCT_KINDS[values.kind as ProductKind];
  const previewColor = values.color || "beige";

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        <Field
          label="商品名"
          htmlFor="product-name"
          required
          counter={`${countChars(values.name)}/${PRODUCT_NAME_MAX}`}
          error={errors.name}
        >
          <input
            id="product-name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "product-name-error" : undefined}
            autoComplete="off"
            className={inputClass}
          />
        </Field>

        <Field label="種類" htmlFor="product-kind" required error={errors.kind}>
          <select
            id="product-kind"
            value={values.kind}
            onChange={(e) => set("kind", e.target.value)}
            aria-invalid={!!errors.kind}
            aria-describedby={errors.kind ? "product-kind-error" : undefined}
            className={inputClass}
          >
            <option value="">選んでください</option>
            {PRODUCT_KIND_KEYS.map((key) => (
              <option key={key} value={key}>
                {PRODUCT_KINDS[key].label}
              </option>
            ))}
          </select>
          {kind && (
            <div
              data-testid="kind-examples"
              className="mt-1 rounded-lg border border-dashed border-line bg-card-alt p-3"
            >
              <p className="text-xs text-muted">
                イラストの例（どちらになるかは、アプリが決めます）
              </p>
              <ul className="mt-2 flex gap-4">
                {([1, 2] as const).map((no) => (
                  <li key={no} className="flex flex-col items-center gap-1">
                    <ProductTile
                      large
                      kind={values.kind}
                      color={previewColor}
                      illustrationNo={no}
                      title={`${kind.label}のイラスト ${no}`}
                    />
                    <span className="text-xs text-muted">{kind.illustrations[no - 1]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Field>

        <FieldGroup legend="色" required error={errors.color} errorId="product-color-error">
          <div className="grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-6">
            {COLOR_KEYS.map((key) => (
              <label
                key={key}
                className="group flex min-h-11 cursor-pointer flex-col items-center gap-1 rounded-lg p-1"
              >
                <input
                  type="radio"
                  name="color"
                  value={key}
                  checked={values.color === key}
                  onChange={() => set("color", key)}
                  className="peer sr-only"
                />
                <span className="rounded-full p-1 ring-2 ring-transparent peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                  <ColorDot color={key} size={28} />
                </span>
                <span className="text-center text-[11px] leading-tight text-muted peer-checked:font-bold peer-checked:text-ink">
                  {COLORS[key].label}
                </span>
              </label>
            ))}
          </div>
        </FieldGroup>

        <FieldGroup legend="季節" required error={errors.season} errorId="product-season-error">
          <div className="flex flex-wrap gap-2">
            {SEASON_KEYS.map((key) => (
              <label key={key} className="cursor-pointer">
                <input
                  type="radio"
                  name="season"
                  value={key}
                  checked={values.season === key}
                  onChange={() => set("season", key)}
                  className="peer sr-only"
                />
                <span className="inline-flex min-h-11 min-w-14 items-center justify-center rounded-full border border-line bg-white px-4 text-sm text-ink peer-checked:border-primary peer-checked:bg-primary peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                  {SEASONS[key].label}
                </span>
              </label>
            ))}
          </div>
        </FieldGroup>

        <Field
          label="メモ"
          htmlFor="product-note"
          counter={`${countChars(values.note)}/${PRODUCT_NOTE_MAX}`}
          error={errors.note}
        >
          <textarea
            id="product-note"
            value={values.note}
            onChange={(e) => set("note", e.target.value)}
            rows={3}
            aria-invalid={!!errors.note}
            aria-describedby={errors.note ? "product-note-error" : undefined}
            className={inputClass}
          />
        </Field>
      </ModalBody>
      <FormFooter error={formError} pending={pending} onCancel={onCancel} />
    </form>
  );
}
