"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { UNSAVED_PLANS_MESSAGE } from "@/lib/catalog";

type UnsavedGuard = {
  // 保存していない案があるか。画面の部品が、あるあいだ true にする（なくなったら false に戻す）
  setDirty: (dirty: boolean) => void;
  // あるときは確認を出し、「はい」で action を行う。ないときは、すぐ行う。
  confirmLeave: (action: () => void) => void;
};

// 入れ物（Provider）がないとき（部品だけのテストなど）は、何も止めない
const UnsavedGuardContext = createContext<UnsavedGuard>({
  setDirty: () => {},
  confirmLeave: (action) => action(),
});

export function useUnsavedGuard(): UnsavedGuard {
  return useContext(UnsavedGuardContext);
}

// 保存していない案があるまま、ほかの画面へ移ろうとしたときの確認。
// - アプリの中のリンク（同じ画面の中以外）: GiftCorner の確認の文を出す（はい／いいえ）。
// - タブを閉じる・再読み込み: ブラウザの標準の確認（文はブラウザが決める）。
// どちらも、保存していない案があるあいだ（dirty）だけ働く。
export function UnsavedGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [dirty, setDirtyState] = useState(false);
  const [pending, setPending] = useState<{ run: () => void } | null>(null);
  // リンクを押した瞬間の値を、state の更新を待たずに読めるようにする
  const dirtyRef = useRef(false);

  const setDirty = useCallback((value: boolean) => {
    dirtyRef.current = value;
    setDirtyState(value);
    if (!value) setPending(null);
  }, []);

  const confirmLeave = useCallback((action: () => void) => {
    if (dirtyRef.current) setPending({ run: action });
    else action();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // アプリの中のリンク（<a>）を押したときの確認。Next.js の Link より先に（キャプチャで）受け取り、
  // 止めてから、「はい」のときだけ router.push で移る。保存していない案があるときだけ働く（dirtyRef）。
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      confirmLeave(() => router.push(`${url.pathname}${url.search}${url.hash}`));
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [confirmLeave, router]);

  const value = useMemo(() => ({ setDirty, confirmLeave }), [setDirty, confirmLeave]);

  return (
    <UnsavedGuardContext.Provider value={value}>
      {children}
      {pending && (
        <Modal title="移動の確認" onClose={() => setPending(null)}>
          <ModalBody>
            <p className="text-base">{UNSAVED_PLANS_MESSAGE}</p>
          </ModalBody>
          <ModalFooter>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                onClick={() => {
                  const { run } = pending;
                  setDirty(false);
                  run();
                }}
                className="sm:min-w-28"
              >
                はい
              </Button>
              {/* まちがえて消さないように、いいえを先に選んでおく */}
              <Button autoFocus onClick={() => setPending(null)} className="sm:min-w-28">
                いいえ
              </Button>
            </div>
          </ModalFooter>
        </Modal>
      )}
    </UnsavedGuardContext.Provider>
  );
}
