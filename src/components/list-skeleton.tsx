import { PageHeader } from "@/components/ui/page-header";

// 一覧を読み込んでいる間に出す、仮の形
export function ListSkeleton({ title }: { title: string }) {
  return (
    <div aria-busy="true">
      <PageHeader title={title} />
      <p className="sr-only" role="status">
        読み込み中…
      </p>
      <ul className="flex animate-pulse flex-col gap-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <li
            key={i}
            className="flex items-center gap-4 rounded-card border border-line bg-card p-4"
          >
            <div className="size-14 shrink-0 rounded-xl bg-sage/25" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-line/60" />
              <div className="h-3 w-1/3 rounded bg-line/40" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
