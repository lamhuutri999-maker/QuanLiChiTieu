"use client";

import { Card, EmptyState } from "@/components/ui";
import { FadeIn } from "@/components/AppShell";
import { GroupShell } from "@/components/GroupShell";
import { formatVND } from "@/lib/money";
import { edgesFor } from "@/lib/group";
import { monthKey } from "@/lib/utils";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, HandCoins, Plus, Receipt, Wallet } from "lucide-react";

export default function GroupDashboardPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <GroupShell groupId={id}>
      {(d) => <Dashboard data={d} groupId={id} />}
    </GroupShell>
  );
}

function Dashboard({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const mk = monthKey();

  const stats = useMemo(() => {
    const monthExpenses = d.expenses.filter((e) => e.occurred_on.startsWith(mk));
    const monthTotal = monthExpenses.reduce((a, e) => a + e.amount, 0);
    const totalAll = d.expenses.reduce((a, e) => a + e.amount, 0);

    // expenses theo dang edgesFor can
    const expList = d.expenses.map((e) => ({
      payers: d.payers.filter((p) => p.expense_id === e.id),
      shares: d.shares.filter((s) => s.expense_id === e.id),
    }));
    const { edges, balances } = edgesFor(d.members, expList, d.payments);
    const myBalance = d.me ? (balances.get(d.me.id) ?? 0) : 0;
    const myMonthShare = d.me
      ? d.shares.filter((s) => s.member_id === d.me!.id && monthExpenses.some((e) => e.id === s.expense_id))
          .reduce((a, s) => a + s.amount, 0)
      : 0;

    const fundBalance = d.funds.reduce((a, f) => {
      const contrib = d.contributions.filter((c) => c.fund_id === f.id).reduce((x, c) => x + c.amount, 0);
      const spent = d.fundExpenses.filter((x) => x.fund_id === f.id).reduce((x, y) => x + y.amount, 0);
      return a + contrib - spent;
    }, 0);

    return { monthTotal, totalAll, edges, balances, myBalance, myMonthShare, fundBalance, monthCount: monthExpenses.length };
  }, [d, mk]);

  const memberName = (mid: string) => d.members.find((m) => m.id === mid)?.display_name ?? "?";

  return (
    <div className="space-y-4">
      {/* So du cua toi + nut them chi */}
      <FadeIn>
        <Card className="bg-gradient-accent p-5 text-white shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm opacity-80">Số dư của tôi trong nhóm</p>
              <p className={`mt-1 text-3xl font-extrabold ${stats.myBalance > 0 ? "" : stats.myBalance < 0 ? "text-red-200" : ""}`}>
                {stats.myBalance > 0 ? "+" : stats.myBalance < 0 ? "−" : ""}
                {formatVND(Math.abs(stats.myBalance))}
              </p>
              <p className="mt-1 text-xs opacity-80">
                {stats.myBalance > 0 ? "Người khác đang nợ bạn" : stats.myBalance < 0 ? "Bạn đang nợ nhóm" : "Đã tất toán"}
              </p>
            </div>
            <Link href={`/groups/${groupId}/expenses/new`} className="tap flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2.5 text-sm font-bold backdrop-blur">
              <Plus size={18} /> Chi nhóm
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-white/15 p-2">
              <p className="text-xs opacity-80">Chi tháng này</p>
              <p className="font-bold">{formatVND(stats.monthTotal)}</p>
            </div>
            <div className="rounded-xl bg-white/15 p-2">
              <p className="text-xs opacity-80">Phần tôi chịu</p>
              <p className="font-bold">{formatVND(stats.myMonthShare)}</p>
            </div>
            <div className="rounded-xl bg-white/15 p-2">
              <p className="text-xs opacity-80">Quỹ chung</p>
              <p className="font-bold">{formatVND(stats.fundBalance)}</p>
            </div>
          </div>
        </Card>
      </FadeIn>

      {/* Rut gon no + Khoan chi gan day: 2 cot tren desktop */}
      <div className="grid gap-4 md:grid-cols-2">
      <FadeIn delay={0.05}>
        <Card className="flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 font-bold"><HandCoins size={16} /> Cách trả ít lần nhất</h3>
            <Link href={`/groups/${groupId}/debts`} className="text-sm text-accent">Chi tiết</Link>
          </div>
          {stats.edges.length === 0 ? (
            <p className="text-sm text-muted">Không ai nợ ai — đã tất toán 🎉</p>
          ) : (
            <div className="space-y-1.5">
              {stats.edges.slice(0, 5).map((e, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-border/40 px-3 py-2 text-sm">
                  <span className="font-medium">{memberName(e.fromId)}</span>
                  <span className="flex items-center gap-1.5 text-muted">
                    trả <b className="text-foreground">{formatVND(e.amount)}</b> cho
                    <ArrowRight size={14} />
                  </span>
                  <span className="font-medium">{memberName(e.toId)}</span>
                </div>
              ))}
              {stats.edges.length > 5 && <p className="text-xs text-muted">+{stats.edges.length - 5} khoản nữa</p>}
            </div>
          )}
        </Card>
      </FadeIn>

      {/* Khoan chi gan day */}
      <FadeIn delay={0.1}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Khoản chi gần đây</h3>
          <Link href={`/groups/${groupId}/expenses`} className="text-sm text-accent">Xem tất cả</Link>
        </div>
        <Card className="mt-2 flex-1 divide-y divide-border">
          {d.expenses.length === 0 && (
            <EmptyState title="Chưa có khoản chi nhóm" hint={`Bấm “Chi nhóm” để ghi khoản đầu tiên`} />
          )}
          {d.expenses.slice(0, 6).map((e) => {
            const payerNames = d.payers.filter((p) => p.expense_id === e.id).map((p) => memberName(p.member_id)).join(", ");
            const partCount = d.participants.filter((p) => p.expense_id === e.id).length;
            return (
              <Link key={e.id} href={`/groups/${groupId}/expenses/${e.id}`} className="tap flex items-center gap-3 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <Receipt size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.note || "Khoản chi nhóm"}</p>
                  <p className="truncate text-xs text-muted">{payerNames} trả · {partCount} người</p>
                </div>
                <span className="text-sm font-bold text-red-500">−{formatVND(e.amount)}</span>
              </Link>
            );
          })}
        </Card>
      </FadeIn>
      </div>

      {/* Links nhanh */}
      <FadeIn delay={0.15}>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Link href={`/groups/${groupId}/funds`}>
            <Card className="tap flex items-center gap-2 p-3 text-sm font-semibold">
              <Wallet size={16} className="text-accent" /> Quỹ chung
            </Card>
          </Link>
          <Link href={`/groups/${groupId}/members`}>
            <Card className="tap flex items-center gap-2 p-3 text-sm font-semibold">
              <Plus size={16} className="text-accent" /> Mời thành viên
            </Card>
          </Link>
        </div>
      </FadeIn>
    </div>
  );
}
