"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FixtureForm } from "@/components/fixture-form";
import { Modal } from "@/components/modal";
import { ProductForm } from "@/components/product-form";
import { Button } from "@/components/ui/button";

const TEXT = {
  product: { button: "商品を登録", title: "商品を登録" },
  fixture: { button: "陳列場所を登録", title: "陳列場所を登録" },
} as const;

// 「商品を登録」「陳列場所を登録」のボタン。押すと、同じ画面にフォームが窓で開く。
// 保存できたら窓を閉じて、サーバーで読み直す（新しいものが一覧の一番上に出る）。
export function CreateButton({ target }: { target: "product" | "fixture" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const text = TEXT[target];

  function close() {
    setOpen(false);
  }
  function saved() {
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button
        variant="primary"
        onClick={() => setOpen(true)}
        className="min-h-12 w-full px-6 text-base sm:w-auto"
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden fill="none">
          <path
            d="M10 4v12M4 10h12"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        {text.button}
      </Button>
      {open && (
        <Modal title={text.title} onClose={close}>
          {target === "product" ? (
            <ProductForm onSaved={saved} onCancel={close} />
          ) : (
            <FixtureForm onSaved={saved} onCancel={close} />
          )}
        </Modal>
      )}
    </>
  );
}
