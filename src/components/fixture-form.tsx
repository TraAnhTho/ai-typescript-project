"use client";

import { useState, type FormEvent } from "react";
import { FixtureMini } from "@/components/fixture-mini";
import { FormFooter } from "@/components/form-footer";
import { ModalBody } from "@/components/modal";
import { Field, inputClass } from "@/components/ui/field";
import {
  EDGE_SLOTS,
  FIXTURE_KIND_KEYS,
  FIXTURE_KINDS,
  FIXTURE_NAME_MAX,
  FIXTURE_NOTE_MAX,
  clamp,
  type FixtureKind,
} from "@/lib/catalog";
import { patchJson, postJson } from "@/lib/post-json";
import { countChars, fixtureInputSchema, toFieldErrors, type FieldErrors } from "@/lib/validation";

export type FixtureFormValues = {
  name: string;
  kind: string;
  tiers: number;
  slotsPerTier: number;
  wallSlots: number;
  floorSlots: number;
  note: string;
};

const EMPTY: FixtureFormValues = {
  name: "",
  kind: "shelf",
  tiers: 3,
  slotsPerTier: 4,
  wallSlots: 0,
  floorSlots: 0,
  note: "",
};

function range(min: number, max: number) {
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

function NumberSelect({
  id,
  label,
  value,
  min,
  max,
  disabled = false,
  required = true,
  hint,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  required?: boolean;
  hint?: string;
  error?: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} htmlFor={id} required={required} hint={hint} error={error}>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} disabled:bg-card-alt disabled:text-muted`}
      >
        {range(min, max).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </Field>
  );
}

// 陳列場所の登録フォーム。編集にも同じものを使う（id があれば、その陳列場所を PATCH で直す）。
export function FixtureForm({
  id,
  initial,
  onSaved,
  onCancel,
}: {
  id?: number;
  initial?: Partial<FixtureFormValues>;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<FixtureFormValues>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const rule = FIXTURE_KINDS[values.kind as FixtureKind] ?? FIXTURE_KINDS.shelf;
  const tiersFixed = rule.tiers.min === rule.tiers.max;

  function set<K extends keyof FixtureFormValues>(key: K, value: FixtureFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  // 種類を変えたら、段の数と区画の数を、新しい範囲に入れ直す
  function changeKind(kind: string) {
    const next = FIXTURE_KINDS[kind as FixtureKind];
    setValues((v) => ({
      ...v,
      kind,
      tiers: clamp(v.tiers, next.tiers),
      slotsPerTier: clamp(v.slotsPerTier, next.slotsPerTier),
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = fixtureInputSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    const result = await (id === undefined
      ? postJson("/api/fixtures", parsed.data)
      : patchJson(`/api/fixtures/${id}`, parsed.data));
    setPending(false);
    if (result.ok) {
      onSaved();
      return;
    }
    if (result.fieldErrors) setErrors(result.fieldErrors);
    setFormError(result.error);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        <Field
          label="名前"
          htmlFor="fixture-name"
          required
          counter={`${countChars(values.name)}/${FIXTURE_NAME_MAX}`}
          error={errors.name}
        >
          <input
            id="fixture-name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "fixture-name-error" : undefined}
            autoComplete="off"
            className={inputClass}
          />
        </Field>

        <Field label="種類" htmlFor="fixture-kind" required error={errors.kind}>
          <select
            id="fixture-kind"
            value={values.kind}
            onChange={(e) => changeKind(e.target.value)}
            className={inputClass}
          >
            {FIXTURE_KIND_KEYS.map((key) => (
              <option key={key} value={key}>
                {FIXTURE_KINDS[key].label}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex items-center gap-4 rounded-lg border border-dashed border-line bg-card-alt p-3">
          <FixtureMini
            kind={values.kind}
            tiers={values.tiers}
            slotsPerTier={values.slotsPerTier}
            wallSlots={values.wallSlots}
            floorSlots={values.floorSlots}
            className="h-20 w-24 shrink-0"
          />
          <p className="text-xs text-muted">
            小さな絵で、区画の数を確かめられます。上は壁、下は床の区画です。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <NumberSelect
            id="fixture-tiers"
            label="段の数"
            value={values.tiers}
            min={rule.tiers.min}
            max={rule.tiers.max}
            disabled={tiersFixed}
            hint={tiersFixed ? "テーブルの段の数は 1 のままです。" : undefined}
            error={errors.tiers}
            onChange={(n) => set("tiers", n)}
          />
          <NumberSelect
            id="fixture-slots"
            label="1 段の区画の数"
            value={values.slotsPerTier}
            min={rule.slotsPerTier.min}
            max={rule.slotsPerTier.max}
            error={errors.slotsPerTier}
            onChange={(n) => set("slotsPerTier", n)}
          />
          <NumberSelect
            id="fixture-wall"
            label="壁の区画の数"
            value={values.wallSlots}
            min={EDGE_SLOTS.min}
            max={EDGE_SLOTS.max}
            required={false}
            error={errors.wallSlots}
            onChange={(n) => set("wallSlots", n)}
          />
          <NumberSelect
            id="fixture-floor"
            label="床の区画の数"
            value={values.floorSlots}
            min={EDGE_SLOTS.min}
            max={EDGE_SLOTS.max}
            required={false}
            error={errors.floorSlots}
            onChange={(n) => set("floorSlots", n)}
          />
        </div>

        <Field
          label="場所のメモ"
          htmlFor="fixture-note"
          counter={`${countChars(values.note)}/${FIXTURE_NOTE_MAX}`}
          error={errors.note}
        >
          <textarea
            id="fixture-note"
            value={values.note}
            onChange={(e) => set("note", e.target.value)}
            rows={3}
            aria-invalid={!!errors.note}
            aria-describedby={errors.note ? "fixture-note-error" : undefined}
            className={inputClass}
          />
        </Field>
      </ModalBody>
      <FormFooter error={formError} pending={pending} onCancel={onCancel} />
    </form>
  );
}
