"use client";

import { Button, Input, MoneyInput, Select } from "@/components/ui";
import { computeShares, type GroupExpense, type Member, type SplitMethod } from "@/lib/group";
import { parseVND, formatVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/lib/types";
import { cn, todayVN } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Plus, X } from "lucide-react";

interface PayerRow { member_id: string; amount: string }

const METHODS: { value: SplitMethod; label: string; hint: string }[] = [
  { value: "equal", label: "Chia đều", hint: "Mọi người chịu bằng nhau" },
  { value: "amount", label: "Theo số tiền", hint: "Mỗi người một số tiền cụ thể" },
  { value: "percent", label: "Phần trăm", hint: "Theo % (tổng = 100%)" },
  { value: "shares", label: "Số suất", hint: "Theo số phần (VD: 2-1-1)" },
];

export function GroupExpenseForm({
  groupId,
  members,
  me,
  categories,
  expense,
  payers: initPayers,
  participants: initParticipants,
}: {
  groupId: string;
  members: Member[];
  me: Member | null;
  categories: Category[];
  expense?: GroupExpense;
  payers?: { member_id: string; amount: number }[];
    participants?: { member_id: string }[];
}) {
  const router = useRouter();
  const isEdit = !!expense;

  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [payerRows, setPayerRows] = useState<PayerRow[]>(
    initPayers?.length
      ? initPayers.map((p) => ({ member_id: p.member_id, amount: String(p.amount) }))
      : [{ member_id: me?.id ?? members[0]?.id ?? "", amount: "" }]
  );
  const [participantIds, setParticipantIds] = useState<string[]>(
    initParticipants?.length ? initParticipants.map((p) => p.member_id) : members.map((m) => m.id)
  );
  const [method, setMethod] = useState<SplitMethod>("equal");
  const [values, setValues] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState(expense?.category_id ?? "");
  const [date, setDate] = useState(expense?.occurred_on ?? todayVN());
  const [note, setNote] = useState(expense?.note ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const total = parseVND(amount) ?? 0;
  const memberName = (id: string) => members.find((m) => m.id === id)?.display_name ?? "?";

  // Tu dong dien so tien nguoi tra dau tien = total khi chi co 1 payer
  function effectivePayers(): { member_id: string; amount: number }[] | string {
    const rows = payerRows.filter((r) => r.member_id);
    if (rows.length === 0) return "Chọn ít nhất 1 người trả";
    const seen = new Set<string>();
    const out: { member_id: string; amount: number }[] = [];
    for (const r of rows) {
      if (seen.has(r.member_id)) return "Một người chỉ trả 1 lần";
      seen.add(r.member_id);
      let amt: number;
      if (rows.length === 1 && r.amount.trim() === "") amt = total;
      else {
        const p = parseVND(r.amount);
        if (p === null || p <= 0) return "Số tiền người trả không hợp lệ";
        amt = p;
      }
      out.push({ member_id: r.member_id, amount: amt });
    }
    return out;
  }

  // Tinh truc tiep moi render (re nhanh, tranh van de memoization cua React Compiler)
  let sharesResult: ReturnType<typeof computeShares> | null = null;
  if (total > 0 && participantIds.length > 0) {
    const numValues: Record<string, number> = {};
    for (const id of participantIds) {
      const raw = values[id] ?? "";
      if (method === "equal") continue;
      const n = method === "percent" || method === "shares" ? parseFloat(raw.replace(",", ".")) : (parseVND(raw) ?? NaN);
      numValues[id] = Number.isFinite(n) ? n : 0;
    }
    sharesResult = computeShares(method, total, participantIds, numValues);
  }

  const pe = effectivePayers();
  const payerSum = typeof pe === "string" ? 0 : pe.reduce((a, x) => a + x.amount, 0);

  function toggleParticipant(id: string) {
    setParticipantIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payers = effectivePayers();
    if (typeof payers === "string") { setError(payers); return; }
    if (payers.reduce((a, p) => a + p.amount, 0) !== total) {
      setError(`Tổng người trả (${formatVND(payers.reduce((a, p) => a + p.amount, 0))}) phải bằng tổng khoản (${formatVND(total)})`);
      return;
    }
    if (!sharesResult) { setError("Nhập số tiền hợp lệ"); return; }
    if ("error" in sharesResult) { setError(sharesResult.error); return; }

    const sharesArr = [...sharesResult.shares.entries()].map(([member_id, amt]) => ({ member_id, amount: amt }));
    const supabase = createClient();

    setSaving(true);
    const args = {
      p_group: groupId,
      p_note: note.trim(),
      p_amount: total,
      p_category_id: categoryId || null,
      p_occurred_on: date,
      p_payers: payers,
      p_participants: participantIds,
      p_shares: sharesArr,
    };
    const { error: rpcErr } = expense
      ? await supabase.rpc("update_group_expense", { p_expense: expense.id, ...args })
      : await supabase.rpc("create_group_expense", args);
    setSaving(false);
    if (rpcErr) { setError(rpcErr.message); return; }
    router.replace(`/groups/${groupId}/expenses`);
    router.refresh();
  }

  const valueLabel = method === "amount" ? "Số tiền (₫)" : method === "percent" ? "Phần trăm (%)" : "Số suất";

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* So tien */}
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Tổng số tiền (₫)</label>
        <MoneyInput placeholder="0" value={amount} onChange={setAmount} className="py-4 text-center text-3xl font-extrabold" required />
      </div>

      {/* Nguoi tra */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-muted">Người trả</label>
          <button type="button" onClick={() => setPayerRows((r) => [...r, { member_id: "", amount: "" }])} className="tap flex items-center gap-1 text-xs font-semibold text-accent">
            <Plus size={14} /> Thêm người trả
          </button>
        </div>
        <div className="space-y-2">
          {payerRows.map((row, i) => (
            <div key={i} className="flex gap-2">
              <Select className="flex-1" value={row.member_id} onChange={(e) => setPayerRows((r) => r.map((x, j) => j === i ? { ...x, member_id: e.target.value } : x))}>
                <option value="">— Chọn —</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
              </Select>
              <MoneyInput className="w-32" placeholder={payerRows.length === 1 ? "= tổng" : "Số tiền"} value={row.amount} onChange={(raw) => setPayerRows((r) => r.map((x, j) => j === i ? { ...x, amount: raw } : x))} />
              {payerRows.length > 1 && (
                <button type="button" onClick={() => setPayerRows((r) => r.filter((_, j) => j !== i))} className="tap px-2 text-muted"><X size={18} /></button>
              )}
            </div>
          ))}
        </div>
        {payerRows.length > 1 && total > 0 && (
          <p className={cn("mt-1 text-xs", payerSum === total ? "text-emerald-500" : "text-amber-500")}>
            Tổng người trả: {formatVND(payerSum)} {payerSum === total ? "✓" : `/ ${formatVND(total)}`}
          </p>
        )}
      </div>

      {/* Nguoi tham gia */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-muted">Người tham gia ({participantIds.length}/{members.length})</label>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const on = participantIds.includes(m.id);
            return (
              <button key={m.id} type="button" onClick={() => toggleParticipant(m.id)}
                className={cn("tap flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
                  on ? "border-transparent bg-accent-solid text-white" : "border-border bg-card text-muted")}>
                {on && <Check size={14} />} {m.display_name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cach chia */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-muted">Cách chia</label>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button key={m.value} type="button" onClick={() => { setMethod(m.value); setValues({}); }}
              className={cn("tap rounded-xl border p-2.5 text-left",
                method === m.value ? "border-accent bg-accent/10" : "border-border bg-card")}>
              <p className="text-sm font-bold">{m.label}</p>
              <p className="text-[11px] text-muted">{m.hint}</p>
            </button>
          ))}
        </div>

        {method !== "equal" && participantIds.length > 0 && (
          <div className="mt-2 space-y-2">
            {participantIds.map((id) => {
              const share = sharesResult && "shares" in sharesResult ? sharesResult.shares.get(id) : undefined;
              return (
                <div key={id} className="flex items-center gap-2">
                  <span className="w-24 truncate text-sm font-medium">{memberName(id)}</span>
                  {method === "amount" ? (
                    <MoneyInput
                      className="flex-1"
                      placeholder={valueLabel}
                      value={values[id] ?? ""}
                      onChange={(raw) => setValues((v) => ({ ...v, [id]: raw }))}
                    />
                  ) : (
                    <Input
                      className="flex-1"
                      inputMode="decimal"
                      placeholder={valueLabel}
                      value={values[id] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [id]: e.target.value }))}
                    />
                  )}
                  {share !== undefined && <span className="w-24 text-right text-xs text-muted">= {formatVND(share)}</span>}
                </div>
              );
            })}
          </div>
        )}
        {sharesResult && "error" in sharesResult && (
          <p className="mt-2 text-sm text-red-500">{sharesResult.error}</p>
        )}
      </div>

      {/* Danh muc + ngay + ghi chu */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ngày</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Danh mục</label>
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">— Không —</option>
            {categories.filter((c) => c.kind === "expense").map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Ghi chú</label>
        <Input placeholder="VD: Ăn tối, xăng xe…" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button type="submit" className="w-full py-4 text-base" disabled={saving}>
        {saving ? "Đang lưu…" : isEdit ? "Lưu thay đổi" : "Lưu khoản chi nhóm"}
      </Button>
      <p className="text-center text-xs text-muted">
        Phần mỗi người chịu sẽ tự ghi vào báo cáo cá nhân của họ (không trừ ví).
      </p>
    </form>
  );
}
