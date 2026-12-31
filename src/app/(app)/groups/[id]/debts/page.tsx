"use client";

import { Button, Card, Input, Select, Sheet } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { formatVND, parseVND } from "@/lib/money";
import { edgesFor, VIETQR_BANKS, vietQRImageUrl } from "@/lib/group";
import { createClient } from "@/lib/supabase/client";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check, Copy, LogOut, QrCode, Send, X } from "lucide-react";

export default function GroupDebtsPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <GroupShell groupId={id}>
      {(d) => <Debts data={d} groupId={id} />}
    </GroupShell>
  );
}

function Debts({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const router = useRouter();
  const [paySheet, setPaySheet] = useState<{ toId: string; suggested: number } | null>(null);
  const [error, setError] = useState("");

  const name = (mid: string) => d.members.find((m) => m.id === mid)?.display_name ?? "?";

  const { edges, balances } = useMemo(() => {
    const expList = d.expenses.map((e) => ({
      payers: d.payers.filter((p) => p.expense_id === e.id),
      shares: d.shares.filter((s) => s.expense_id === e.id),
    }));
    return edgesFor(d.members, expList, d.payments);
  }, [d]);

  const myBalance = d.me ? (balances.get(d.me.id) ?? 0) : 0;
  const pendingForMe = d.payments.filter((p) => p.status === "pending" && (p.to_member_id === d.me?.id || p.from_member_id === d.me?.id));
  const history = d.payments.filter((p) => p.status === "confirmed");

  async function respondPayment(pid: string, status: "confirmed" | "rejected") {
    const supabase = createClient();
    await supabase.from("debt_payments").update({ status, confirmed_at: new Date().toISOString() }).eq("id", pid);
    d.refresh();
  }

  async function leave() {
    if (!confirm("Rời nhóm? Lịch sử vẫn được giữ. (Chỉ được rời khi không còn nợ)")) return;
    const supabase = createClient();
    const { error } = await supabase.rpc("leave_group", { p_group: groupId });
    if (error) { alert(error.message); return; }
    router.push("/groups");
  }

  return (
    <div className="space-y-4">
      {/* So du cua toi */}
      <Card className="bg-gradient-accent p-5 text-white shadow-lg">
        <p className="text-sm opacity-80">Số dư của tôi</p>
        <p className={`mt-1 text-3xl font-extrabold ${myBalance > 0 ? "" : myBalance < 0 ? "text-red-200" : ""}`}>
          {myBalance > 0 ? "+" : myBalance < 0 ? "−" : ""}{formatVND(Math.abs(myBalance))}
        </p>
        <p className="mt-1 text-xs opacity-80">
          {myBalance > 0 ? "Người khác nợ bạn" : myBalance < 0 ? "Bạn nợ nhóm" : "Đã tất toán"}
        </p>
      </Card>

      {/* Tat toan goi y */}
      <Card className="p-4">
        <h3 className="mb-2 font-bold">Gợi ý thanh toán (ít lần chuyển nhất)</h3>
        {edges.length === 0 ? (
          <p className="text-sm text-muted">Mọi người đã tất toán.</p>
        ) : (
          <div className="space-y-2">
            {edges.map((e, i) => {
              const isMine = e.fromId === d.me?.id || e.toId === d.me?.id;
              return (
                <div key={i} className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm ${isMine ? "bg-accent/10" : "bg-border/40"}`}>
                  <span className="font-medium">{name(e.fromId)}</span>
                  <span className="text-muted">→ {formatVND(e.amount)} →</span>
                  <span className="font-medium">{name(e.toId)}</span>
                  {e.fromId === d.me?.id && (
                    <Button className="ml-2 !px-3 !py-1.5 text-xs" onClick={() => setPaySheet({ toId: e.toId, suggested: e.amount })}>
                      Đã chuyển
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Thanh toan cho minh (duoc nhan) */}
      {myBalance > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">Bạn được nhận</h3>
          <p className="mb-2 text-sm text-muted">Chia sẻ thông tin nhận tiền để người khác chuyển khoản:</p>
          <PayoutEditor me={d.me!} groupId={groupId} onSaved={d.refresh} />
        </Card>
      )}

      {/* Cho toi xac nhan (toi la nguoi nhan) */}
      {pendingForMe.some((p) => p.to_member_id === d.me?.id) && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">Chờ bạn xác nhận đã nhận</h3>
          <div className="space-y-2">
            {pendingForMe.filter((p) => p.to_member_id === d.me?.id).map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-sm dark:bg-amber-500/10">
                <span><b>{name(p.from_member_id)}</b> báo đã chuyển {formatVND(p.amount)}</span>
                <span className="flex gap-1.5">
                  <button onClick={() => respondPayment(p.id, "confirmed")} className="tap flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-white"><Check size={14} /> Nhận</button>
                  <button onClick={() => respondPayment(p.id, "rejected")} className="tap flex items-center gap-1 rounded-lg bg-red-500 px-2.5 py-1.5 text-xs font-bold text-white"><X size={14} /> Từ chối</button>
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Lich su thanh toan */}
      {history.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">Lịch sử thanh toán</h3>
          <div className="space-y-1.5 text-sm">
            {history.slice(0, 10).map((p) => (
              <div key={p.id} className="flex justify-between">
                <span>{name(p.from_member_id)} → {name(p.to_member_id)}</span>
                <span className="font-semibold text-emerald-500">{formatVND(p.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Bang so du tat ca */}
      <Card className="p-4">
        <h3 className="mb-2 font-bold">Số dư tất cả thành viên</h3>
        <div className="space-y-1 text-sm">
          {d.members.map((m) => {
            const b = balances.get(m.id) ?? 0;
            return (
              <div key={m.id} className="flex justify-between">
                <span>{m.display_name}{m.id === d.me?.id ? " (tôi)" : ""}</span>
                <span className={b > 0 ? "font-semibold text-emerald-500" : b < 0 ? "font-semibold text-red-500" : "text-muted"}>
                  {b > 0 ? "+" : b < 0 ? "−" : ""}{formatVND(Math.abs(b))}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <Button variant="ghost" className="w-full text-red-500" onClick={leave}>
        <LogOut size={16} /> Rời nhóm
      </Button>

      {/* Sheet thanh toan */}
      <PaymentSheet
        open={!!paySheet}
        toId={paySheet?.toId ?? ""}
        suggested={paySheet?.suggested ?? 0}
        members={d.members}
        me={d.me}
        groupId={groupId}
        groupName={d.group?.name ?? ""}
        onClose={() => setPaySheet(null)}
        onDone={() => { setPaySheet(null); d.refresh(); }}
        setError={setError}
      />
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}

function PayoutEditor({ me, groupId, onSaved }: { me: import("@/lib/group").Member; groupId: string; onSaved: () => void }) {
  const [bank, setBank] = useState(me.bank_code ?? "");
  const [accNo, setAccNo] = useState(me.account_no ?? "");
  const [accName, setAccName] = useState(me.account_name ?? "");
  const [saved, setSaved] = useState(false);

  async function save() {
    const supabase = createClient();
    await supabase.rpc("set_payout_info", {
      p_group: groupId,
      p_bank_code: bank,
      p_account_no: accNo,
      p_account_name: accName,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    onSaved();
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Select value={bank} onChange={(e) => setBank(e.target.value)}>
          <option value="">Ngân hàng…</option>
          {VIETQR_BANKS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
        </Select>
        <Input placeholder="Số tài khoản" inputMode="numeric" value={accNo} onChange={(e) => setAccNo(e.target.value)} />
      </div>
      <Input placeholder="Tên chủ tài khoản" value={accName} onChange={(e) => setAccName(e.target.value)} />
      <Button variant="secondary" className="w-full" onClick={save} disabled={!bank || !accNo || !accName}>
        {saved ? "Đã lưu ✓" : "Lưu thông tin nhận tiền"}
      </Button>
      {(!bank || !accNo) && <p className="text-xs text-amber-500">Chưa có thông tin NH — người trả sẽ không thấy QR.</p>}
    </div>
  );
}

function PaymentSheet({
  open, toId, suggested, members, me, groupId, groupName, onClose, onDone, setError,
}: {
  open: boolean;
  toId: string;
  suggested: number;
  members: import("@/lib/group").Member[];
  me: import("@/lib/group").Member | null;
  groupId: string;
  groupName: string;
  onClose: () => void;
  onDone: () => void;
  setError: (e: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const to = members.find((m) => m.id === toId);

  // reset khi mo sheet moi
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) { setAmount(suggested ? String(suggested) : ""); setNote(""); }
  }

  const amt = parseVND(amount);
  const qrUrl = to?.bank_code && to?.account_no && to?.account_name && amt
    ? vietQRImageUrl({
        bankCode: to.bank_code,
        accountNo: to.account_no,
        accountName: to.account_name,
        amount: amt,
        memo: `QLCT ${groupName} ${note || "tra no"}`.slice(0, 50),
      })
    : null;

  async function create() {
    if (!amt || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    if (!me) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("debt_payments").insert({
      group_id: groupId,
      from_member_id: me.id,
      to_member_id: toId,
      amount: amt,
      note: note.trim(),
    });
    setSaving(false);
    if (error) { setError(error.message); return; }
    onDone();
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Trả cho ${to?.display_name ?? "?"}`}>
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Số tiền (₫)</label>
          <Input inputMode="numeric" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="py-3 text-center text-2xl font-extrabold" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ghi chú</label>
          <Input placeholder="VD: Chuyển khoản MB" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {qrUrl ? (
          <div className="rounded-xl border border-border p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="VietQR" className="mx-auto w-48 rounded-lg" />
            <p className="mt-2 flex items-center justify-center gap-1 text-xs text-muted"><QrCode size={13} /> Quét bằng app ngân hàng</p>
            <CopyButton text={`${to?.account_name} - ${to?.account_no} (${to?.bank_code}) - ${formatVND(amt ?? 0)} - ${note || "tra no"}`} />
          </div>
        ) : (
          <p className="rounded-xl bg-border/40 p-3 text-xs text-muted">
            {to?.display_name} chưa cập nhật thông tin nhận tiền. Vào trang <b>Công nợ</b> khi có số dư dương để thêm STK ngân hàng — QR sẽ hiện tại đây.
          </p>
        )}

        <Button className="w-full" onClick={create} disabled={saving || !amt || amt <= 0}>
          <Send size={16} /> {saving ? "Đang tạo…" : "Tôi đã chuyển — chờ xác nhận"}
        </Button>
        <p className="text-center text-xs text-muted">Nợ chỉ được trừ sau khi {to?.display_name} xác nhận đã nhận.</p>
      </div>
    </Sheet>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="tap mt-1 text-xs font-semibold text-accent"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      <Copy size={12} className="mr-1 inline" />{copied ? "Đã copy ✓" : "Sao chép thông tin CK"}
    </button>
  );
}
