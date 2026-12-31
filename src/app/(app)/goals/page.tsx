"use client";

import { Button, Card, EmptyState, Input, Sheet, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/utils";
import { motion } from "framer-motion";
import { Car, Gift, Home, Minus, PiggyBank, Plus, Smartphone, Target, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface Goal {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  deadline: string | null;
  icon: string;
  color: string;
  created_at: string;
}

const ICON_CHOICES = ["piggy-bank", "target", "gift", "car", "home", "smartphone"];
const COLORS = ["#f97316", "#3b82f6", "#8b5cf6", "#10b981", "#ef4444", "#ec4899", "#eab308"];

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [sheet, setSheet] = useState<"new" | { goal: Goal; mode: "in" | "out" } | null>(null);
  const [celebrate, setCelebrate] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.from("savings_goals").select("*").order("created_at");
    setGoals(data ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load async sau mount
    load();
  }, [load]);

  async function remove(id: string) {
    if (!confirm("Xóa mục tiêu này?")) return;
    const supabase = createClient();
    await supabase.from("savings_goals").delete().eq("id", id);
    load();
  }

  if (goals === null) return <div className="space-y-3"><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>;

  const totalSaved = goals.reduce((a, g) => a + g.saved_amount, 0);
  const totalTarget = goals.reduce((a, g) => a + g.target_amount, 0);

  return (
    <div className="space-y-4">
      <PageTitle>Mục tiêu tiết kiệm</PageTitle>

      <Card className="bg-gradient-accent p-5 text-white shadow-lg">
        <p className="text-sm opacity-80">Tổng đã tiết kiệm</p>
        <p className="mt-1 text-3xl font-extrabold">{formatVND(totalSaved)}</p>
        <p className="mt-1 text-xs opacity-80">/ {formatVND(totalTarget)} mục tiêu</p>
        {totalTarget > 0 && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white transition-all" style={{ width: `${Math.min(100, (totalSaved / totalTarget) * 100)}%` }} />
          </div>
        )}
      </Card>

      {goals.length === 0 ? (
        <Card><EmptyState icon={<PiggyBank size={40} className="text-muted" />} title="Chưa có mục tiêu" hint="Đặt mục tiêu: Xe máy, Du lịch, Quỹ khẩn cấp…" /></Card>
      ) : (
        <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
        {goals.map((g) => {
          const pct = Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100));
          const done = g.saved_amount >= g.target_amount;
          return (
            <Card key={g.id} className="p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: g.color }}>
                    {g.icon === "target" ? <Target size={18} /> : g.icon === "car" ? <Car size={18} /> : g.icon === "home" ? <Home size={18} /> : g.icon === "smartphone" ? <Smartphone size={18} /> : g.icon === "gift" ? <Gift size={18} /> : <PiggyBank size={18} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold">{g.name}</p>
                    <p className="text-xs text-muted">
                      {formatVND(g.saved_amount)} / {formatVND(g.target_amount)} · {pct}%
                      {g.deadline ? ` · hạn ${fmtDate(g.deadline)}` : ""}
                    </p>
                  </div>
                </div>
                {done && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-500">ĐẠT!</span>}
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-border">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: g.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" className="flex-1 !py-2 text-xs" onClick={() => setSheet({ goal: g, mode: "in" })}>
                  <Plus size={14} /> Nạp tiền
                </Button>
                <Button variant="secondary" className="flex-1 !py-2 text-xs" onClick={() => setSheet({ goal: g, mode: "out" })} disabled={g.saved_amount <= 0}>
                  <Minus size={14} /> Rút
                </Button>
                <button onClick={() => remove(g.id)} className="tap rounded-xl bg-red-500/10 px-3 text-red-500"><Trash2 size={15} /></button>
              </div>
            </Card>
          );
        })}
        </div>
      )}

      <Button variant="secondary" className="w-full" onClick={() => setSheet("new")}>
        <Plus size={16} /> Tạo mục tiêu mới
      </Button>

      {(() => {
        const adjust = sheet !== "new" ? sheet : null;
        return (
          <Sheet open={!!sheet} onClose={() => setSheet(null)}
            title={sheet === "new" ? "Tạo mục tiêu" : adjust ? (adjust.mode === "in" ? `Nạp vào “${adjust.goal.name}”` : `Rút từ “${adjust.goal.name}”`) : ""}>
            {sheet === "new" && <GoalForm onSaved={() => { setSheet(null); load(); }} />}
            {adjust && (
              <AdjustForm goal={adjust.goal} mode={adjust.mode} onDone={async () => {
                const wasDone = adjust.goal.saved_amount >= adjust.goal.target_amount;
                const gid = adjust.goal.id;
                await load();
                setSheet(null);
                // an mung nhe khi dat muc tieu
                const updated = (await createClient().from("savings_goals").select("*").eq("id", gid).single()).data;
                if (!wasDone && updated && updated.saved_amount >= updated.target_amount) {
                  setCelebrate(updated.id);
                  setTimeout(() => setCelebrate(null), 2600);
                }
              }} />
            )}
          </Sheet>
        );
      })()}

      {celebrate && <Confetti />}
    </div>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 40 }, (_, i) => i);
  const colors = ["#f97316", "#3b82f6", "#8b5cf6", "#10b981", "#ef4444", "#eab308", "#ec4899"];
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {pieces.map((i) => (
        <motion.span
          key={i}
          className="absolute top-0 block h-2.5 w-1.5 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length] }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: "110vh", opacity: [1, 1, 0], rotate: 360 + i * 30 }}
          transition={{ duration: 1.8 + (i % 5) * 0.3, delay: (i % 10) * 0.08, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

function GoalForm({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [icon, setIcon] = useState("piggy-bank");
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    const amt = parseVND(target);
    if (!name.trim()) { setError("Nhập tên mục tiêu"); return; }
    if (amt === null || amt <= 0) { setError("Nhập số tiền mục tiêu"); return; }
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("savings_goals").insert({
      user_id: user.id, name: name.trim(), target_amount: amt,
      deadline: deadline || null, icon, color,
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div className="space-y-4">
      <Input placeholder="Tên mục tiêu (VD: Xe máy, Du lịch)" value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Số tiền mục tiêu (₫)</label>
        <Input inputMode="numeric" placeholder="0" value={target} onChange={(e) => setTarget(e.target.value)} className="py-3 text-center text-2xl font-extrabold" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Hạn (tùy chọn)</label>
        <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Icon</p>
        <div className="flex gap-2">
          {ICON_CHOICES.map((ic) => (
            <button key={ic} type="button" onClick={() => setIcon(ic)}
              className={`tap flex h-10 w-10 items-center justify-center rounded-xl border text-lg ${icon === ic ? "border-accent bg-accent/10" : "border-border"}`}>
              {ic === "target" ? <Target size={18} /> : ic === "car" ? <Car size={18} /> : ic === "home" ? <Home size={18} /> : ic === "smartphone" ? <Smartphone size={18} /> : ic === "gift" ? <Gift size={18} /> : <PiggyBank size={18} />}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Màu</p>
        <div className="flex gap-2">
          {COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)}
              className={`tap h-8 w-8 rounded-full border-2 ${color === c ? "border-foreground" : "border-transparent"}`}
              style={{ background: c }} aria-label={c} />
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Tạo mục tiêu"}</Button>
    </div>
  );
}

function AdjustForm({ goal, mode, onDone }: { goal: Goal; mode: "in" | "out"; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    const amt = parseVND(amount);
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    setSaving(true);
    const supabase = createClient();
    const delta = mode === "in" ? amt : -amt;
    const { error: e } = await supabase.rpc("goal_adjust", { p_goal: goal.id, p_delta: delta });
    setSaving(false);
    if (e) { setError(e.message); return; }
    onDone();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Đã có {formatVND(goal.saved_amount)} / {formatVND(goal.target_amount)}</p>
      <Input inputMode="numeric" placeholder="Số tiền (₫)" value={amount} onChange={(e) => setAmount(e.target.value)} className="py-3 text-center text-2xl font-extrabold" />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : mode === "in" ? "Nạp tiền" : "Rút tiền"}</Button>
    </div>
  );
}
