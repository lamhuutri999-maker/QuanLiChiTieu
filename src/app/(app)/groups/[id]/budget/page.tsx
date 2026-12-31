"use client";

import { Button, Card, Input, Select } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { monthKey, monthLabel } from "@/lib/utils";
import { useParams } from "next/navigation";
import { useFinance } from "@/lib/useFinance";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

export default function GroupBudgetPage() {
  const { id } = useParams<{ id: string }>();
  const { categories } = useFinance();
  return (
    <GroupShell groupId={id}>
      {(d) => <Budget data={d} groupId={id} categories={categories} />}
    </GroupShell>
  );
}

function Budget({
  data: d, groupId, categories,
}: {
  data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>;
  groupId: string;
  categories: import("@/lib/types").Category[];
}) {
  const [catId, setCatId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const mk = monthKey();
  const monthDate = `${mk}-01`;

  const monthExpenses = d.expenses.filter((e) => e.occurred_on.startsWith(mk));
  const spentByCat = new Map<string, number>();
  let monthTotal = 0;
  for (const e of monthExpenses) {
    monthTotal += e.amount;
    const key = e.category_id ?? "none";
    spentByCat.set(key, (spentByCat.get(key) ?? 0) + e.amount);
  }

  const current = d.budgets.filter((b) => b.month.startsWith(mk));
  const expenseCats = categories.filter((c) => c.kind === "expense");

  async function save() {
    const amt = parseVND(amount);
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    const supabase = createClient();
    let del = supabase.from("group_budgets").delete().eq("group_id", groupId).eq("month", monthDate);
    del = catId ? del.eq("category_id", catId) : del.is("category_id", null);
    await del;
    const { error } = await supabase.from("group_budgets").insert({
      group_id: groupId, month: monthDate, category_id: catId || null, amount: amt,
    });
    if (error) { setError(error.message); return; }
    setAmount("");
    d.refresh();
  }

  async function remove(id: string) {
    const supabase = createClient();
    await supabase.from("group_budgets").delete().eq("id", id);
    d.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4 md:grid md:grid-cols-2 md:items-start md:gap-4 md:space-y-0">
      <Card className="p-4">
        <h3 className="mb-2 font-bold">Đặt ngân sách {monthLabel(mk)}</h3>
        <div className="space-y-3">
          <Select value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">Tổng chi nhóm</option>
            {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Input inputMode="numeric" placeholder="Số tiền (₫)" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button className="w-full" onClick={save}><Plus size={16} /> Lưu ngân sách</Button>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-bold">Tiến độ tháng này</h3>
        {current.length === 0 ? (
          <p className="text-sm text-muted">Chưa đặt ngân sách. Đã chi: <b>{formatVND(monthTotal)}</b></p>
        ) : (
          <div className="space-y-3">
            {/* tong */}
            {(() => {
              const totalBudget = current.filter((b) => !b.category_id).reduce((a, b) => a + b.amount, 0);
              const rows = current.map((b) => {
                const spent = b.category_id ? (spentByCat.get(b.category_id) ?? 0) : monthTotal;
                const pct = b.amount > 0 ? Math.min(100, Math.round((spent / b.amount) * 100)) : 0;
                const cat = categories.find((c) => c.id === b.category_id);
                const over = spent > b.amount;
                const warn = !over && spent / b.amount >= 0.8;
                return { b, spent, pct, cat, over, warn };
              });
              return (
                <>
                  {totalBudget > 0 && (() => {
                    const pct = Math.min(100, Math.round((monthTotal / totalBudget) * 100));
                    const over = monthTotal > totalBudget;
                    return (
                      <div>
                        <div className="mb-1 flex justify-between text-sm"><span className="font-bold">Tổng chi</span><span className={over ? "font-bold text-red-500" : "text-muted"}>{formatVND(monthTotal)} / {formatVND(totalBudget)}</span></div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-border/60"><div className={`h-full rounded-full ${over ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} /></div>
                      </div>
                    );
                  })()}
                  {rows.filter((r) => r.b.category_id).map(({ b, spent, pct, cat, over, warn }) => (
                    <div key={b.id}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span>{cat?.name ?? "?"}</span>
                        <span className="flex items-center gap-2">
                          <span className={over ? "font-bold text-red-500" : warn ? "font-bold text-amber-500" : "text-muted"}>{formatVND(spent)} / {formatVND(b.amount)}</span>
                          <button onClick={() => remove(b.id)} className="text-red-500"><Trash2 size={14} /></button>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-border/60">
                        <div className={`h-full rounded-full ${over ? "bg-red-500" : warn ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        )}
      </Card>
      </div>

      {/* Chi theo danh muc thang */}
      <Card className="p-4">
        <h3 className="mb-2 font-bold">Chi theo danh mục ({monthLabel(mk)})</h3>
        <div className="space-y-1.5 text-sm">
          {[...spentByCat.entries()].sort((a, b) => b[1] - a[1]).map(([cid, amt]) => {
            const cat = categories.find((c) => c.id === (cid === "none" ? null : cid));
            return (
              <div key={cid} className="flex justify-between">
                <span>{cat?.name ?? "Khác"}</span>
                <b>{formatVND(amt)}</b>
              </div>
            );
          })}
          {spentByCat.size === 0 && <p className="text-muted">Chưa có chi tháng này.</p>}
        </div>
      </Card>
    </div>
  );
}
