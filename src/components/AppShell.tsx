"use client";

import { cn } from "@/lib/utils";
import { BackgroundTasks } from "@/components/BackgroundTasks";
import { motion } from "framer-motion";
import { BarChart3, LayoutDashboard, Plus, Receipt, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const NAV = [
  { href: "/overview", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/transactions", label: "Giao dịch", icon: Receipt },
  { href: "/groups", label: "Nhóm", icon: Users },
  { href: "/reports", label: "Báo cáo", icon: BarChart3 },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

export function AppShell({ userName, children }: { userName: string; children: ReactNode }) {
  const pathname = usePathname();
  const hideNav = pathname.startsWith("/transactions/new") || /^\/transactions\/[^/]+$/.test(pathname) || pathname === "/onboarding";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      <BackgroundTasks />
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/80 px-5 py-3 backdrop-blur pt-safe">
        <div>
          <p className="text-xs text-muted">Xin chào,</p>
          <h1 className="text-base font-bold leading-tight">{userName}</h1>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-accent text-sm font-bold text-white">
          {userName.slice(0, 1).toUpperCase()}
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">{children}</main>

      {!hideNav && (
        <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg border-t border-border bg-card/90 pb-safe backdrop-blur">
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
              className="tap absolute -top-7 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-2xl bg-gradient-accent text-white shadow-lg"
            >
              <Plus size={26} strokeWidth={2.5} />
            </Link>
          </div>
        </nav>
      )}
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
