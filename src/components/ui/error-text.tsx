import type { ReactNode } from "react";

// 画面に出す、赤いエラーの文（保存の失敗、上限、AI の失敗など）
export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}
