"use client";

import { Card, EmptyState } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { formatVND } from "@/lib/money";
import { fmtDate, monthKey } from "@/lib/utils";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { useMemo } from "react";

export default function GroupExpensesPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <GroupShell groupId={id}>
      {(d) => <ExpensesList data={d} groupId={id} />}
    </GroupShell>
  );
}

function ExpensesList({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const mk = monthKey();
  const name = (mid: string) => d.members.find((m) => m.id === mid)?.display_name ?? "?";

  const grouped = useMemo(() => {
    const map = new Map<string, typeof d.expenses>();
    for (const e of d.expenses) {
      const list = map.get(e.occurred_on) ?? [];
      list.push(e);
      map.set(e.occurred_on, list);
    }
    return [...map.entries()];
  }, [d]);

  const monthTotal = d.expenses.filter((e) => e.occurred_on.startsWith(mk)).reduce((a, e) => a + e.amount, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Tổng chi nhóm tháng này: <b className="text-foreground">{formatVND(monthTotal)}</b></p>
        <Link href={`/groups/${groupId}/expenses/new`} className="tap flex items-center gap-1 rounded-xl bg-gradient-accent px-3 py-2 text-sm font-semibold text-white">
          <Plus size={16} /> Thêm
        </Link>
      </div>

      {d.expenses.length === 0 ? (
        <Card><EmptyState title="Chưa có khoản chi nhóm" hint="Bấm + Thêm để ghi khoản đầu tiên" /></Card>
      ) : (
        grouped.map(([date, list]) => (
          <div key={date}>
            <p className="mb-1.5 mt-2 text-xs font-semibold uppercase tracking-wide text-muted">{fmtDate(date)}</p>
            <Card className="divide-y divide-border">
              {list.map((e) => {
                const payers = d.payers.filter((p) => p.expense_id === e.id).map((p) => `${name(p.member_id)} ${formatVND(p.amount)}`).join(", ");
                const myShare = d.shares.find((s) => s.expense_id === e.id && s.member_id === d.me?.id)?.amount;
                return (
                  <Link key={e.id} href={`/groups/${groupId}/expenses/${e.id}`} className="tap flex items-center gap-3 px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                      <Receipt size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.note || "Khoản chi nhóm"}</p>
                      <p className="truncate text-xs text-muted">{payers}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-red-500">{formatVND(e.amount)}</p>
                      {myShare !== undefined && myShare > 0 && (
                        <p className="text-[11px] text-muted">phần tôi: {formatVND(myShare)}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </Card>
          </div>
        ))
      )}
    </div>
  );
}
