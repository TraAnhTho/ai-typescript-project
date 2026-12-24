"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 作成と保存済みの案を先に置く。商品と陳列場所は準備のためのメニュー。
const ITEMS: { href: string; label: string }[] = [
  { href: "/plans/new", label: "陳列案を作る" },
  { href: "/plans", label: "保存した案" },
  { href: "/products", label: "商品一覧" },
  { href: "/fixtures", label: "陳列場所一覧" },
];

// 今開いている画面（いちばん長く合うもの）。/plans/new では「陳列計画」を光らせない。
export function activeHref(pathname: string): string | undefined {
  return ITEMS.filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .map((i) => i.href)
    .sort((a, b) => b.length - a.length)[0];
}

// スマートフォンでは 2 列。広い画面では 1 行に並べる。
export function MainNav() {
  const pathname = usePathname();
  const current = activeHref(pathname);
  return (
    <nav aria-label="メインメニュー" className="grid grid-cols-2 gap-1 sm:flex sm:justify-center">
      {ITEMS.map((item) => {
        const active = item.href === current;
        const create = item.href === "/plans/new";
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center justify-center rounded-lg border px-2.5 text-center text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3 ${
              create
                ? `bg-primary text-white hover:bg-primary/90 ${active ? "border-honey ring-1 ring-honey" : "border-primary"}`
                : active
                  ? "border-nav bg-nav/15 text-primary"
                  : "border-transparent text-primary hover:bg-nav/10"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
