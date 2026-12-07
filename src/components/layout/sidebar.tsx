"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Archive,
  Bell,
  CalendarDays,
  ChevronsUpDown,
  FileText,
  Images,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Mic,
  Settings,
  Siren,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/components/ui";
import { BrandMark, BrandName } from "./brand";
import { NAV_GROUPS } from "./nav";
import { selectEdition } from "@/features/editions/select-action";
import { signOut } from "@/features/auth/actions";
import type { AppRole } from "@/lib/auth/roles";

const ICONS = {
  dashboard: LayoutDashboard,
  bell: Bell,
  users: Users,
  landmark: Landmark,
  mic: Mic,
  calendar: CalendarDays,
  tasks: ListChecks,
  alert: Siren,
  image: Images,
  wallet: Wallet,
  file: FileText,
  archive: Archive,
  settings: Settings,
} as const;

type Props = {
  role: AppRole;
  roleLabel: string;
  userName: string;
  userInitials: string;
  editions: { id: string; label: string }[];
  activeEditionId: string | null;
  unread: number;
};

function SidebarContent({ role, roleLabel, userName, userInitials, editions, activeEditionId, unread, onNavigate }: Props & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [pending, start] = useTransition();
  return (
    <div className="flex h-full flex-col px-3.5 pt-5 pb-4 text-navy-200">
      <div className="flex items-center gap-3 px-2">
        <BrandMark />
        <div>
          <BrandName className="block text-[24px] leading-none" />
          <span className="mt-1 block text-[10.5px] leading-tight text-[#8fa0bc]">
            Forum international
            <br />
            du leadership féminin
          </span>
        </div>
      </div>

      <div className="mx-1.5 mt-5 mb-4 rounded-lg border border-[#213b60] bg-navy-800 px-3 py-2">
        <label htmlFor="edition-select" className="block text-[10.5px] tracking-[0.1em] text-[#8fa0bc] uppercase">
          Édition
        </label>
        {editions.length === 0 ? (
          <p className="mt-0.5 text-[13px] text-navy-300">Aucune édition</p>
        ) : (
          <div className="relative">
            <select
              id="edition-select"
              value={activeEditionId ?? ""}
              disabled={pending}
              onChange={(e) =>
                start(async () => {
                  const res = await selectEdition(e.target.value);
                  if (res.ok) toast.success(res.message);
                  else toast.error(res.error);
                })
              }
              className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[14px] font-medium text-white focus:outline-none"
            >
              {editions.map((e) => (
                <option key={e.id} value={e.id} className="text-ink">
                  {e.label}
                </option>
              ))}
            </select>
            <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-0 size-3.5 -translate-y-1/2" />
          </div>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-px overflow-y-auto" aria-label="Navigation principale">
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi} className={cn(gi > 0 && "mt-2 border-t border-[#1b3355] pt-2")}>
            {group
              .filter((i) => !i.roles || i.roles.includes(role))
              .map((item) => {
                const Icon = ICONS[item.icon as keyof typeof ICONS];
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] transition-colors",
                      active ? "bg-navy-700 font-medium text-white" : "hover:bg-navy-800 hover:text-white",
                    )}
                  >
                    {active && <span className="absolute top-2 bottom-2 -left-3.5 w-[3px] rounded-r bg-gold-500" />}
                    <Icon className={cn("size-[17px]", active ? "text-gold-500" : "text-navy-400")} strokeWidth={1.75} />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/notifications" && unread > 0 && (
                      <span className="tabular rounded-full bg-gold-500 px-1.5 text-[11px] font-semibold text-navy-900" aria-label={`${unread} non lues`}>
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </Link>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="mt-3 flex items-center gap-2.5 border-t border-[#1b3355] px-1.5 pt-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-500 text-[12px] font-semibold text-navy-900">{userInitials}</span>
        <Link href="/parametres/mon-compte" onClick={onNavigate} className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-white">{userName}</span>
          <span className="block truncate text-[11.5px] text-[#8fa0bc]">{roleLabel}</span>
        </Link>
        <form action={signOut}>
          <button type="submit" className="rounded-md p-2 text-navy-400 hover:bg-navy-800 hover:text-white" aria-label="Se déconnecter" title="Se déconnecter">
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function Sidebar(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 bg-navy-900 lg:block">
        <SidebarContent {...props} />
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-navy-900 px-4 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="rounded-md p-2 text-white" aria-label="Ouvrir le menu">
          <Menu className="size-5" />
        </button>
        <div className="flex items-center gap-2.5">
          <BrandMark size="sm" />
          <BrandName className="text-[20px]" />
        </div>
        <Link href="/notifications" className="relative rounded-md p-2 text-white" aria-label={`Notifications${props.unread ? ` (${props.unread} non lues)` : ""}`}>
          <Bell className="size-5" />
          {props.unread > 0 && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-gold-500" />}
        </Link>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} aria-label="Fermer le menu" />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-navy-900 shadow-xl">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-md p-1.5 text-navy-300" aria-label="Fermer le menu">
              <X className="size-5" />
            </button>
            <SidebarContent {...props} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
