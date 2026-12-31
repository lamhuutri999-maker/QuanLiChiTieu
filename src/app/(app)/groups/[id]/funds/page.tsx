"use client";

import { Button, Card, EmptyState, Input, Select, Sheet } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { HandCoins, PiggyBank, Plus } from "lucide-react";
import { fmtDate } from "@/lib/utils";

export default function GroupFundsPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <GroupShell groupId={id}>
      {(d) => <Funds data={d} groupId={id} />}
    </GroupShell>
  );
}

function Funds({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const [fundSheet, setFundSheet] = useState<"new" | "contribute" | "spend" | null>(null);
  const [targetFund, setTargetFund] = useState<string | null>(null);

  const fundStats = useMemo(() => {
    return d.funds.map((f) => {
      const contrib = d.contributions.filter((c) => c.fund_id === f.id).reduce((a, c) => a + c.amount, 0);
      const spent = d.fundExpenses.filter((x) => x.fund_id === f.id).reduce((a, x) => a + x.amount, 0);
      const byMember = new Map<string, number>();
      for (const c of d.contributions.filter((x) => x.fund_id === f.id)) {
        byMember.set(c.member_id, (byMember.get(c.member_id) ?? 0) + c.amount);
      }
      const notContributed = d.members.filter((m) => !byMember.has(m.id)).map((m) => m.display_name);
      return { fund: f, contrib, spent, balance: contrib - spent, byMember, notContributed };
    });
  }, [d]);

  const totalBalance = fundStats.reduce((a, f) => a + f.balance, 0);
  const activity = useMemo(() => {
    const name = (mid: string) => d.members.find((m) => m.id === mid)?.display_name ?? "?";
    const items: { id: string; date: string; text: string; amount: number; kind: "in" | "out" }[] = [];
    for (const c of d.contributions) {
      items.push({ id: `c-${c.id}`, date: c.created_at, text: `${name(c.member_id)} đóng quỹ`, amount: c.amount, kind: "in" });
    }
    for (const x of d.fundExpenses) {
      items.push({ id: `e-${x.id}`, date: x.created_at, text: `${name(x.payer_id)} chi quỹ: ${x.note || "—"}`, amount: x.amount, kind: "out" });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  }, [d]);

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-accent p-5 text-white shadow-lg">
        <p className="text-sm opacity-80">Tổng quỹ chung</p>
        <p className="mt-1 text-3xl font-extrabold">{formatVND(totalBalance)}</p>
      </Card>

      {d.funds.length === 0 ? (
        <Card><EmptyState icon={<PiggyBank size={40} className="text-muted" />} title="Chưa có quỹ" hint="Tạo quỹ chung để cả nhóm đóng góp và chi tiêu." /></Card>
      ) : (
        <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
        {fundStats.map((fs) => (
          <Card key={fs.fund.id} className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold">{fs.fund.name}</h3>
              <span className="text-lg font-extrabold">{formatVND(fs.balance)}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-border/40 p-2"><p className="text-muted">Đã đóng</p><p className="font-bold">{formatVND(fs.contrib)}</p></div>
              <div className="rounded-lg bg-border/40 p-2"><p className="text-muted">Đã chi</p><p className="font-bold text-red-500">{formatVND(fs.spent)}</p></div>
              <div className="rounded-lg bg-border/40 p-2"><p className="text-muted">Mục tiêu</p><p className="font-bold">{fs.fund.target_amount ? formatVND(fs.fund.target_amount) : "—"}</p></div>
            </div>
            {fs.notContributed.length > 0 && (
              <p className="mt-2 text-xs text-amber-500">Chưa đóng: {fs.notContributed.join(", ")}</p>
            )}
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" className="flex-1 !py-2 text-xs" onClick={() => { setTargetFund(fs.fund.id); setFundSheet("contribute"); }}>
                <Plus size={14} /> Đóng quỹ
              </Button>
              <Button variant="secondary" className="flex-1 !py-2 text-xs" onClick={() => { setTargetFund(fs.fund.id); setFundSheet("spend"); }}>
                <HandCoins size={14} /> Chi từ quỹ
              </Button>
            </div>
          </Card>
        ))}
        </div>
      )}

      <Button variant="secondary" className="w-full" onClick={() => setFundSheet("new")}>
        <Plus size={16} /> Tạo quỹ mới
      </Button>

      {activity.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">Hoạt động quỹ</h3>
          <div className="space-y-1.5 text-sm">
            {activity.map((a) => (
              <div key={a.id} className="flex items-center justify-between">
                <span className="min-w-0 flex-1 truncate">{a.text}<span className="ml-1 text-xs text-muted">{fmtDate(a.date.slice(0, 10))}</span></span>
                <span className={`font-bold ${a.kind === "in" ? "text-emerald-500" : "text-red-500"}`}>{a.kind === "in" ? "+" : "−"}{formatVND(a.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <FundSheet
        mode={fundSheet}
        funds={d.funds}
        members={d.members}
        me={d.me}
        groupId={groupId}
        targetFundId={targetFund}
        onClose={() => { setFundSheet(null); setTargetFund(null); }}
        onDone={() => { setFundSheet(null); setTargetFund(null); d.refresh(); }}
      />
    </div>
  );
}

function FundSheet({
  mode, funds, members, me, groupId, targetFundId, onClose, onDone,
}: {
  mode: "new" | "contribute" | "spend" | null;
  funds: import("@/lib/group").GroupFund[];
  members: import("@/lib/group").Member[];
  me: import("@/lib/group").Member | null;
  groupId: string;
  targetFundId: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [fundId, setFundId] = useState(targetFundId ?? funds[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [payerId, setPayerId] = useState(me?.id ?? "");
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // reset khi doi mode
  const [lastMode, setLastMode] = useState(mode);
  if (mode !== lastMode) {
    setLastMode(mode);
    if (mode === "contribute" || mode === "spend") setFundId(targetFundId ?? funds[0]?.id ?? "");
    setAmount(""); setNote(""); setError("");
  }

  const title = mode === "new" ? "Tạo quỹ mới" : mode === "contribute" ? "Đóng quỹ" : "Chi từ quỹ";

  async function save() {
    setError("");
    const supabase = createClient();
    setSaving(true);
    if (mode === "new") {
      const { error } = await supabase.from("group_funds").insert({
        group_id: groupId,
        name: name.trim() || "Quỹ chung",
        target_amount: parseVND(target),
      });
      if (error) setError(error.message);
      else onDone();
    } else if (mode === "contribute") {
      const amt = parseVND(amount);
      if (!amt || amt <= 0) { setError("Nhập số tiền"); setSaving(false); return; }
      if (!me) { setSaving(false); return; }
      const { error } = await supabase.from("fund_contributions").insert({
        fund_id: fundId,
        group_id: groupId,
        member_id: me.id,
        amount: amt,
        note: note.trim(),
      });
      if (error) setError(error.message);
      else onDone();
    } else if (mode === "spend") {
      const amt = parseVND(amount);
      if (!amt || amt <= 0) { setError("Nhập số tiền"); setSaving(false); return; }
      if (!payerId) { setError("Chọn người chi"); setSaving(false); return; }
      const { error } = await supabase.from("fund_expenses").insert({
        fund_id: fundId,
        group_id: groupId,
        payer_id: payerId,
        beneficiary_id: beneficiaryId || null,
        amount: amt,
        note: note.trim(),
      });
      if (error) setError(error.message);
      else onDone();
    }
    setSaving(false);
  }

  return (
    <Sheet open={!!mode} onClose={onClose} title={title}>
      <div className="space-y-4">
        {mode === "new" && (
          <>
            <Input placeholder="Tên quỹ (VD: Quỹ sinh nhật, Quỹ đi chơi)" value={name} onChange={(e) => setName(e.target.value)} />
            <div>
              <label className="mb-1 block text-sm font-medium text-muted">Mục tiêu (₫, tùy chọn)</label>
              <Input inputMode="numeric" placeholder="0" value={target} onChange={(e) => setTarget(e.target.value)} />
            </div>
          </>
        )}
        {(mode === "contribute" || mode === "spend") && funds.length > 1 && (
          <Select value={fundId} onChange={(e) => setFundId(e.target.value)}>
            {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Select>
        )}
        {mode === "spend" && (
          <>
            <Select value={payerId} onChange={(e) => setPayerId(e.target.value)}>
              <option value="">Người chi…</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
            </Select>
            <Select value={beneficiaryId} onChange={(e) => setBeneficiaryId(e.target.value)}>
              <option value="">Dành cho… (tùy chọn)</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
            </Select>
          </>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Số tiền (₫)</label>
          <Input inputMode="numeric" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="py-3 text-center text-2xl font-extrabold" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ghi chú</label>
          <Input placeholder="VD: Tiền nhà, Ăn tối…" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <Button className="w-full" onClick={save} disabled={saving || (mode !== "new" && funds.length === 0)}>
          {saving ? "Đang lưu…" : "Lưu"}
        </Button>
      </div>
    </Sheet>
  );
}
