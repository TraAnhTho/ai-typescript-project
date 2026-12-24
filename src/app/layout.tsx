import type { Metadata } from "next";
import { Geist, Geist_Mono, Shippori_Mincho } from "next/font/google";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { MainNav } from "@/components/main-nav";
import { UnsavedGuardProvider } from "@/components/unsaved-guard";
import { getCurrentUser } from "@/lib/session";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 明朝体は、見出し（h1）とアプリの名前だけに使う
const shipporiMincho = Shippori_Mincho({
  variable: "--font-shippori",
  weight: ["500", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GiftCorner AI",
  description: "ギフトコーナーの商品の並べ方を、AI が 3 つ考えてくれるアプリです。",
};

// すべての画面の外側。ヘッダーに、アプリの名前、メニュー、ログインしている人の名前、ログアウトを出す。
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} ${shipporiMincho.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <UnsavedGuardProvider>
          <header className="relative z-10 border-b border-line bg-card">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 sm:px-6">
              <div className="flex w-full items-center justify-between gap-2 lg:contents">
                <Link
                  href="/"
                  className="flex min-h-11 min-w-0 items-center gap-2 font-serif text-base font-bold tracking-wide text-ink sm:text-lg"
                >
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-honey/30 text-terracotta"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      width="20"
                      height="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="8" width="14" height="9" rx="1.5" />
                      <rect x="2" y="5.5" width="16" height="3" rx="1" />
                      <path d="M10 5.5V17M10 5.5C8 2.5 5 3 6 5s4 .5 4 .5Zm0 0c2-3 5-2.5 4-.5s-4 .5-4 .5Z" />
                    </svg>
                  </span>
                  <span className="truncate">GiftCorner AI</span>
                </Link>
                {user && (
                  <div className="flex shrink-0 items-center gap-1 text-sm text-muted lg:order-3">
                    <span className="max-w-12 truncate sm:max-w-32">{user.name}</span>
                    <span className="hidden sm:inline">さん</span>
                    <LogoutButton />
                  </div>
                )}
              </div>
              {user && (
                <div className="w-full lg:order-2 lg:w-auto lg:flex-1">
                  <MainNav />
                </div>
              )}
            </div>
          </header>
          <div className={`flex flex-1 flex-col${user ? " gift-shop-frame" : ""}`}>
            <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">{children}</main>
          </div>
        </UnsavedGuardProvider>
      </body>
    </html>
  );
}
