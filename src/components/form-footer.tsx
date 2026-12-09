import { Button } from "@/components/ui/button";
import { ErrorText } from "@/components/ui/error-text";
import { ModalFooter } from "@/components/modal";

// フォームの下に固定される部分: 全体のエラー、「保存」、「キャンセル」
// ModalFooter は "use client" の部品なので、ここは Server / Client のどちらからも使える
export function FormFooter({
  error,
  pending,
  onCancel,
}: {
  error: string | null;
  pending: boolean;
  onCancel: () => void;
}) {
  return (
    <ModalFooter>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onCancel} disabled={pending} className="sm:min-w-28">
          キャンセル
        </Button>
        <Button type="submit" variant="primary" disabled={pending} className="sm:min-w-28">
          {pending ? "保存中…" : "保存"}
        </Button>
      </div>
    </ModalFooter>
  );
}
