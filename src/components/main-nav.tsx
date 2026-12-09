"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = {
  width: 18,
  height: 18,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const ITEMS: { href: string; label: string; icon: ReactNode }[] = [
  {
    href: "/products",
    label: "商品一覧",
    // ギフトの箱
    icon: (
      <svg {...icon}>
        <rect x="3" y="8" width="14" height="9" rx="1.5" />
        <rect x="2" y="5.5" width="16" height="3" rx="1" />
        <path d="M10 5.5V17M10 5.5C8 2.5 5 3 6 5s4 .5 4 .5Zm0 0c2-3 5-2.5 4-.5s-4 .5-4 .5Z" />
      </svg>
    ),
  },
  {
    href: "/fixtures",
    label: "陳列場所一覧",
    // 棚
    icon: (
      <svg {...icon}>
        <rect x="3" y="2.5" width="14" height="15" rx="1" />
        <path d="M3 7.5h14M3 12.5h14M7 7.5v-3M12 12.5v-3" />
      </svg>
    ),
  },
];

// 今開いている画面は、下から淡い青を重ね、はちみつ色の下線をつける。
export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="メインメニュー" className="flex gap-2">
      {ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3.5 text-sm font-semibold text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              active
                ? "border-honey bg-linear-to-t from-nav/35 to-transparent"
                : "border-nav/45 hover:border-nav hover:bg-linear-to-t hover:from-nav/20 hover:to-transparent"
            }`}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
