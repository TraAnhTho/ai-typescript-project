import Link from "next/link";
import type { ReactNode } from "react";

// 画面の先頭に 1 つだけ置く見出し（h1）。明朝の見出しの下に、はちみつ色の二重線。
export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center text-sm text-primary hover:underline"
        >
          ← {back.label}
        </Link>
      )}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-bold tracking-wide text-ink">{title}</h1>
          {description && <div className="mt-1 text-sm text-muted">{description}</div>}
        </div>
        {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto">{actions}</div>}
      </div>
      <div aria-hidden className="mt-3 h-[5px] border-y border-honey" />
    </div>
  );
}
