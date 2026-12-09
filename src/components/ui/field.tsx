import type { ReactNode } from "react";

// 入力欄の見た目。高さは 44px 以上。<input className={inputClass} /> のように使う。
export const inputClass =
  "min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink shadow-sm placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 aria-invalid:border-danger aria-invalid:ring-danger/20";

function RequiredMark() {
  return (
    <span
      aria-hidden
      className="ml-1.5 rounded bg-terracotta/10 px-1.5 py-0.5 text-xs font-medium text-terracotta"
    >
      必須
    </span>
  );
}

// ラベル・入力欄・エラーをまとめる。htmlFor と入力欄の id を同じにする。
// エラーがある入力欄には aria-invalid と aria-describedby={`${id}-error`} を付ける。
// counter: 「0/30」のような文字数の表示（ラベルの右に出る）
export function Field({
  label,
  htmlFor,
  required = false,
  hint,
  counter,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: ReactNode;
  counter?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
          {label}
          {required && <RequiredMark />}
        </label>
        {counter && <span className="text-xs text-muted">{counter}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// ラジオボタンのように、まとまった選択肢のグループ（legend つき）
export function FieldGroup({
  legend,
  required = false,
  error,
  errorId,
  children,
}: {
  legend: string;
  required?: boolean;
  error?: string;
  errorId: string;
  children: ReactNode;
}) {
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-1 text-sm font-semibold text-ink">
        {legend}
        {required && <RequiredMark />}
      </legend>
      {children}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
