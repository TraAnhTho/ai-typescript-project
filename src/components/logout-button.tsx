"use client";

import { useRouter } from "next/navigation";
import { useUnsavedGuard } from "@/components/unsaved-guard";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  const { confirmLeave } = useUnsavedGuard();

  async function logout() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <Button
      variant="ghost"
      onClick={() => confirmLeave(() => void logout())}
      className="px-2 sm:px-4"
    >
      ログアウト
    </Button>
  );
}
