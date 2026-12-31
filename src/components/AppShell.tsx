"use client";

import { BackgroundTasks } from "@/components/BackgroundTasks";
import { ProfileView } from "@/components/ProfileView";
import { UserAvatar } from "@/components/UserAvatar";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { BarChart3, LayoutDashboard, Plus, Receipt, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const NAV = [
  { href: "/overview", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/transactions", label: "Giao dịch", icon: Receipt },
  { href: "/groups", label: "Nhóm", icon: Users },
  { href: "/reports", label: "Báo cáo", icon: BarChart3 },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return !!t.closest("input, textarea, select, [contenteditable='true']");
}

export function AppShell({ userName, children }: { userName: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [meId, setMeId] = useState<string | null>(null);
  const [viewProfile, setViewProfile] = useState(false);
  const hideNav = pathname.startsWith("/transactions/new") || /^\/transactions\/[^/]+$/.test(pathname) || pathname === "/onboarding";

  useEffect(() => {
    let live = true;
    createClient().auth.getUser().then(({ data }) => {
      if (live) setMeId(data.user?.id ?? null);
    });
    return () => {
      live = false;
    };
  }, []);

  // Phim "N" mo form them giao dich (khong kich hoat khi dang go trong o nhap)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      router.push("/transactions/new");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div className="min-h-dvh">
      <BackgroundTasks />

      {/* ===== Sidebar: may tinh & tablet (>=768px) ===== */}
      {/* 768-1023: chi icon (w-18) | >=1024: day du (w-64) */}
      <aside className="glass fixed inset-y-0 left-0 z-40 hidden w-[4.5rem] flex-col border-r border-border bg-card/95 backdrop-blur md:flex lg:w-64">
        <Link href="/overview" className="flex items-center gap-3 px-4 pb-4 pt-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-accent text-white shadow-md">
            <Receipt size={20} />
          </span>
          <span className="hidden text-base font-extrabold leading-tight lg:block">
            Quản Lý<br />Chi Tiêu
          </span>
        </Link>

        <Link
          href="/transactions/new"
          className="tap mx-3 mb-4 flex items-center justify-center gap-2 rounded-xl bg-fab px-4 py-3 text-sm font-bold text-white shadow-md transition-transform hover:scale-[1.02] active:scale-95"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span className="hidden lg:inline">Thêm giao dịch</span>
          <kbd className="ml-1 hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold lg:inline">N</kbd>
        </Link>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={cn(
                  "tap flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-accent/10 text-accent"
                    : "text-muted hover:bg-border/50 hover:text-foreground"
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 2} className="shrink-0" />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={() => meId && setViewProfile(true)}
            className="tap flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-border/50"
          >
            <UserAvatar name={userName} size={36} />
            <span className="hidden min-w-0 lg:block">
              <span className="block truncate text-sm font-semibold">{userName}</span>
              <span className="block text-xs text-muted">Xem hồ sơ</span>
            </span>
          </button>
        </div>
      </aside>

      {/* ===== Header + bottom nav: chi dien thoai (<768px) ===== */}
      <header className="glass sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/80 px-5 py-3 backdrop-blur pt-safe md:hidden">
        <div>
          <p className="text-xs text-muted">Xin chào,</p>
          <h1 className="text-base font-bold leading-tight">{userName}</h1>
        </div>
        <button type="button" onClick={() => meId && setViewProfile(true)} aria-label="Xem hồ sơ của tôi" className="tap">
          <UserAvatar name={userName} size={36} />
        </button>
      </header>

      <main className="md:pl-[4.5rem] lg:pl-64">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 md:px-8 md:pb-10 lg:px-10">
          {children}
        </div>
      </main>

      {!hideNav && (
        <nav className="glass fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg border-t border-border bg-card/90 pb-safe backdrop-blur md:hidden">
          <div className="relative flex items-end justify-around px-2 pt-2">
            {NAV.slice(0, 2).map((item) => (
              <NavItem key={item.href} {...item} active={pathname.startsWith(item.href)} />
            ))}
            <div className="w-16" />
            {NAV.slice(2).map((item) => (
              <NavItem key={item.href} {...item} active={pathname.startsWith(item.href)} />
            ))}
            <Link
              href="/transactions/new"
              aria-label="Thêm giao dịch"
              className="tap absolute -top-7 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-2xl bg-fab text-white shadow-lg"
            >
              <Plus size={26} strokeWidth={2.5} />
            </Link>
          </div>
        </nav>
      )}

      <ProfileView userId={viewProfile ? meId : null} fallbackName={userName} onClose={() => setViewProfile(false)} />
    </div>
  );
}

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Receipt; active: boolean }) {
  return (
    <Link href={href} className={cn("tap flex flex-col items-center gap-0.5 px-3 py-1.5 text-[11px] font-medium", active ? "text-accent" : "text-muted")}>
      <Icon size={22} strokeWidth={active ? 2.5 : 2} />
      {label}
    </Link>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-lg font-bold">{children}</h2>;
}

export function FadeIn({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
