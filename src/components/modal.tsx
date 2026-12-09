"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

// 同じ画面で開くフォーム用の窓（<dialog> の showModal）。
// パソコンでは真ん中、360px の幅では下から出る大きなシートになる。Esc で閉じる（入力は残さない）。
// 開いているときだけ表示する（親が open で出し分ける）。閉じたら onClose が呼ばれる。
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden rounded-card border border-line bg-card p-0 text-ink shadow-xl backdrop:bg-ink/60 open:flex max-sm:mt-auto max-sm:mb-0 max-sm:max-h-[94dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      <div className="shrink-0 px-5 pt-4 pb-3 sm:px-6">
        <h2 id={titleId} className="font-serif text-xl font-bold tracking-wide">
          {title}
        </h2>
        <div aria-hidden className="mt-2 h-[5px] border-y border-honey" />
      </div>
      {children}
    </dialog>
  );
}

// フォームの、スクロールする部分
export function ModalBody({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-3 sm:px-6">
      {children}
    </div>
  );
}

// フォームの、下に固定されるボタンの部分
export function ModalFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-card-alt px-5 py-3 sm:px-6">
      {children}
    </div>
  );
}
