"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { Field, inputClass } from "@/components/ui/field";
import { PLAN_NOTE_MAX, PLAN_TITLE_MAX } from "@/lib/catalog";
import { countChars, type FieldErrors } from "@/lib/validation";

// スタジオの右の詳細にある、「この案を選ぶ」と、タイトルとメモの欄（保存）。
// 開くまでは「この案を選ぶ」のボタンだけ。値と送る処理は、親（PlanGenerator）が持つ。
export function PlanSaveBox({
  open,
  onOpen,
  title,
  note,
  onTitleChange,
  onNoteChange,
  errors,
  formError,
  saving,
  onSave,
}: {
  open: boolean;
  onOpen: () => void;
  title: string;
  note: string;
  onTitleChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  errors: FieldErrors;
  formError: string | null;
  saving: boolean;
  onSave: () => void;
}) {
  if (!open) {
    return (
      <Button variant="primary" onClick={onOpen} className="w-full sm:w-auto">
        この案を選ぶ
      </Button>
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label="この案を保存"
      className="flex flex-col gap-4 border-t border-line pt-4"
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
          onChange={(e) => onTitleChange(e.target.value)}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "plan-title-error" : undefined}
          autoComplete="off"
          autoFocus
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
          onChange={(e) => onNoteChange(e.target.value)}
          rows={3}
          aria-invalid={!!errors.note}
          aria-describedby={errors.note ? "plan-note-error" : undefined}
          disabled={saving}
          className={inputClass}
        />
      </Field>
      {formError && <ErrorText>{formError}</ErrorText>}
      <Button type="submit" variant="primary" disabled={saving} className="w-full sm:w-auto">
        {saving ? "保存中…" : "保存"}
      </Button>
    </form>
  );
}
