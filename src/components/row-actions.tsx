"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDelete, DeleteRefusedError } from "@/components/confirm-delete";
import { FixtureForm } from "@/components/fixture-form";
import { Modal } from "@/components/modal";
import { ProductForm } from "@/components/product-form";
import { Button } from "@/components/ui/button";
import type { FixtureRow } from "@/lib/fixtures";
import type { ProductRow } from "@/lib/products";

type Props = { target: "product"; item: ProductRow } | { target: "fixture"; item: FixtureRow };

const TEXT = {
  product: { title: "商品を編集", path: "/api/products" },
  fixture: { title: "陳列場所を編集", path: "/api/fixtures" },
} as const;

// 一覧の 1 件ごとの「編集」と「削除する」。
// 編集は、登録と同じフォームを、今の値を入れて窓で開く。保存できたら窓を閉じて、サーバーで読み直す。
// 削除は、はい／いいえを聞いてから。消せない理由（409 など）は、確認の中に赤い文字で出す。
export function RowActions(props: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const text = TEXT[props.target];

  function close() {
    setEditing(false);
  }
  function saved() {
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    const response = await fetch(`${text.path}/${props.item.id}`, { method: "DELETE" });
    if (response.ok) {
      router.refresh();
      return;
    }
    if (response.status === 409) {
      const data: { error?: unknown } = await response.json().catch(() => ({}));
      if (typeof data.error === "string") throw new DeleteRefusedError(data.error);
    }
    throw new Error(`DELETE failed: ${response.status}`);
  }

  return (
    <div className="flex flex-wrap items-start gap-2">
      <Button onClick={() => setEditing(true)} aria-label={`${props.item.name}を編集`}>
        編集
      </Button>
      <ConfirmDelete message="削除しますか？" onConfirm={remove} />
      {editing && (
        <Modal title={text.title} onClose={close}>
          {props.target === "product" ? (
            <ProductForm
              id={props.item.id}
              initial={{ ...props.item, note: props.item.note ?? "" }}
              onSaved={saved}
              onCancel={close}
            />
          ) : (
            <FixtureForm
              id={props.item.id}
              initial={{ ...props.item, note: props.item.note ?? "" }}
              onSaved={saved}
              onCancel={close}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
