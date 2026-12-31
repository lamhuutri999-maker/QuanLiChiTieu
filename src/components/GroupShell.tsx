"use client";

import { Card, Skeleton } from "@/components/ui";
import { useGroupData } from "@/lib/useGroupData";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ArrowLeft, HandCoins, Home, PiggyBank, ScrollText, Users, Wallet, Receipt } from "lucide-react";

const SUBNAV = [
  { suffix: "", label: "Tổng quan", icon: Home },
  { suffix: "/expenses", label: "Chi tiêu", icon: Receipt },
  { suffix: "/debts", label: "Công nợ", icon: HandCoins },
  { suffix: "/funds", label: "Quỹ", icon: Wallet },
  { suffix: "/budget", label: "Ngân sách", icon: PiggyBank },
  { suffix: "/members", label: "Thành viên", icon: Users },
  { suffix: "/audit", label: "Nhật ký", icon: ScrollText },
];

export function useGroupShell(groupId: string) {
  return useGroupData(groupId);
}

export function GroupShell({
  groupId,
  children,
}: {
  groupId: string;
  children: (data: ReturnType<typeof useGroupData>) => ReactNode;
}) {
  const data = useGroupData(groupId);
  const pathname = usePathname();
  const base = `/groups/${groupId}`;

  if (data.loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (!data.group) {
    return <Card className="p-6 text-center text-sm text-muted">Không tìm thấy nhóm hoặc bạn không phải thành viên.</Card>;
  }

  return (
    <div className="space-y-4">
      {/* Header nhom */}
      <Card className="bg-gradient-accent p-4 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/groups" className="mb-1 inline-flex items-center gap-1 text-xs opacity-80">
              <ArrowLeft size={12} /> Tất cả nhóm
            </Link>
            <h1 className="text-xl font-extrabold">{data.group.name}</h1>
            <p className="text-xs opacity-80">{data.members.length}/10 thành viên</p>
          </div>
          <div className="flex -space-x-2">
            {data.members.slice(0, 5).map((m) => (
              <span key={m.id} title={m.display_name}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/40 bg-white/25 text-xs font-bold">
                {m.display_name.slice(0, 1).toUpperCase()}
              </span>
            ))}
            {data.members.length > 5 && (
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/40 bg-white/25 text-xs font-bold">
                +{data.members.length - 5}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Sub nav: tab ngang — mobile cuon, desktop wrap + sticky */}
      <div className="glass flex gap-1.5 overflow-x-auto pb-1 md:sticky md:top-2 md:z-20 md:flex-wrap md:overflow-visible md:rounded-2xl md:border md:border-border md:bg-background/85 md:p-1.5 md:backdrop-blur">
        {SUBNAV.map((item) => {
          const href = item.suffix === "" ? base : `${base}${item.suffix}`;
          const active = item.suffix === ""
            ? pathname === base
            : pathname.startsWith(`${base}${item.suffix}`);
          const Icon = item.icon;
          return (
            <Link
              key={item.suffix}
              href={href}
              className={cn(
                "tap flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                active ? "bg-gradient-accent text-white" : "bg-card border border-border text-muted hover:border-accent/50 hover:text-foreground"
              )}
            >
              <Icon size={15} /> {item.label}
            </Link>
          );
        })}
      </div>

      {children(data)}
    </div>
  );
}
