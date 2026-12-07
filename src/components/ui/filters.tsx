"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { cn, Input, Select } from "./index";

function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const set = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in updates)) next.delete("page");
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  return { params, set, pending };
}

export function SearchBox({ placeholder = "Rechercher…", param = "q", className }: { placeholder?: string; param?: string; className?: string }) {
  const { params, set, pending } = useQueryUpdater();
  const current = params.get(param) ?? "";
  const [value, setValue] = useState(current);
  useEffect(() => {
    if (value === current) return;
    const t = setTimeout(() => set({ [param]: value.trim() || null }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className={cn("relative", className)}>
      {pending ? (
        <Loader2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-muted" />
      ) : (
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      )}
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="pl-9" aria-label={placeholder} />
    </div>
  );
}

export function FilterSelect({
  param,
  label,
  options,
  allLabel,
  className,
}: {
  param: string;
  label: string;
  options: { value: string; label: string }[];
  allLabel: string;
  className?: string;
}) {
  const { params, set } = useQueryUpdater();
  return (
    <Select value={params.get(param) ?? ""} onChange={(e) => set({ [param]: e.target.value || null })} aria-label={label} className={cn("md:w-auto md:min-w-44", className)}>
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}

export function Pagination({ page, total, pageSize }: { page: number; total: number; pageSize: number }) {
  const { set } = useQueryUpdater();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[12.5px] text-muted">
      <span>
        {from}–{to} sur {total}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} className="grid size-8 place-items-center rounded-md border border-line bg-white disabled:opacity-40" aria-label="Page précédente">
            <ChevronLeft className="size-4" />
          </button>
          <span className="px-2 text-ink">
            {page} / {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })} className="grid size-8 place-items-center rounded-md border border-line bg-white disabled:opacity-40" aria-label="Page suivante">
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export function TabLinks({ param, tabs }: { param: string; tabs: { value: string; label: string; count?: number }[] }) {
  const { params, set } = useQueryUpdater();
  const current = params.get(param) ?? "";
  return (
    <div className="-mb-px flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const active = current === t.value;
        return (
          <button
            key={t.value || "all"}
            type="button"
            onClick={() => set({ [param]: t.value || null })}
            className={cn(
              "flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-medium whitespace-nowrap",
              active ? "border-gold-500 text-navy-900" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="rounded-full bg-[#f0f2f5] px-2 text-[11.5px] text-[#475467]">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
