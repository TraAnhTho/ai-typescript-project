"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 並べても、ヘッダーの 1 行（max-w-3xl）に収まるように、絵はつけない。360px では折り返す。
const ITEMS: { href: string; label: string }[] = [
  { href: "/products", label: "商品一覧" },
  { href: "/fixtures", label: "陳列場所一覧" },
  { href: "/plans", label: "陳列計画" },
  { href: "/plans/new", label: "陳列案を作る" },
];

// 今開いている画面（いちばん長く合うもの）。/plans/new では「陳列計画」を光らせない。
export function activeHref(pathname: string): string | undefined {
  return ITEMS.filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .map((i) => i.href)
    .sort((a, b) => b.length - a.length)[0];
}

// 今開いている画面は、下から淡い青を重ね、はちみつ色の下線をつける。
export function MainNav() {
  const pathname = usePathname();
  const current = activeHref(pathname);
  return (
    <nav aria-label="メインメニュー" className="flex flex-wrap gap-x-1 sm:gap-x-2">
      {ITEMS.map((item) => {
        const active = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center border-b-2 px-2.5 text-sm font-semibold text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3.5 ${
              active
                ? "border-honey bg-linear-to-t from-nav/35 to-transparent"
                : "border-nav/45 hover:border-nav hover:bg-linear-to-t hover:from-nav/20 hover:to-transparent"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
