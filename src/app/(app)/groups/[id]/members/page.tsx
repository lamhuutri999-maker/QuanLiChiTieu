"use client";

import { Button, Card, Input, Sheet } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { ProfileView } from "@/components/ProfileView";
import { UserAvatar } from "@/components/UserAvatar";
import { formatVND } from "@/lib/money";
import { edgesFor } from "@/lib/group";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Crown, Link2, Share2, Ticket, Trash2, UserMinus, UserPlus } from "lucide-react";
import QRCode from "qrcode";

export default function GroupMembersPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <GroupShell groupId={id}>
      {(d) => <Members data={d} groupId={id} />}
    </GroupShell>
  );
}

function Members({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const [inviteSheet, setInviteSheet] = useState(false);
  const [error, setError] = useState("");
  const [profiles, setProfiles] = useState<Record<string, { display_name: string; avatar_url: string | null }>>({});
  const [viewUser, setViewUser] = useState<{ id: string; name: string } | null>(null);

  // Lay avatar/name ho so cua cac thanh vien (RLS: nguoi cung nhom xem duoc)
  const memberIds = d.members.map((m) => m.user_id).join(",");
  useEffect(() => {
    if (!memberIds) return;
    let live = true;
    createClient()
      .from("profiles")
      .select("id,display_name,avatar_url")
      .in("id", memberIds.split(","))
      .then(({ data }) => {
        if (!live || !data) return;
        const map: Record<string, { display_name: string; avatar_url: string | null }> = {};
        for (const p of data) map[p.id] = p;
        setProfiles(map);
      });
    return () => {
      live = false;
    };
  }, [memberIds]);

  const { balances } = useMemo(() => {
    const expList = d.expenses.map((e) => ({
      payers: d.payers.filter((p) => p.expense_id === e.id),
      shares: d.shares.filter((s) => s.expense_id === e.id),
    }));
    return edgesFor(d.members, expList, d.payments);
  }, [d]);

  async function act(fn: () => Promise<{ error: { message: string } | null }>) {
    setError("");
    const { error } = await fn();
    if (error) setError(error.message);
    else d.refresh();
  }

  const supabase = () => createClient();

  return (
    <div className="space-y-4">
      {/* Moi thanh vien */}
      <Card className="p-4">
        <h3 className="mb-2 font-bold">Thành viên ({d.members.length}/10)</h3>
        <div className="space-y-1">
          {d.members.map((m) => {
            const bal = balances.get(m.id) ?? 0;
            const isMe = m.id === d.me?.id;
            return (
              <div key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <UserAvatar name={m.display_name} path={profiles[m.user_id]?.avatar_url} size={36}
                  onClick={() => setViewUser({ id: m.user_id, name: m.display_name })} />
                <button type="button" onClick={() => setViewUser({ id: m.user_id, name: m.display_name })}
                  className="tap min-w-0 flex-1 text-left">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                    {m.display_name}
                    {m.role === "owner" && <Crown size={13} className="text-amber-500" />}
                    {isMe && <span className="text-xs text-muted">(tôi)</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {bal > 0 ? `được nhận ${formatVND(bal)}` : bal < 0 ? `đang nợ ${formatVND(-bal)}` : "đã tất toán"}
                  </p>
                </button>
                {d.isOwner && !isMe && (
                  <div className="flex gap-1">
                    {m.role !== "owner" ? (
                      <button
                        className="tap rounded-lg bg-border/50 px-2 py-1 text-xs font-medium"
                        onClick={() => act(async () => await supabase().rpc("set_member_role", { p_group: groupId, p_member: m.id, p_role: "owner" }))}
                      >
                        Làm TT
                      </button>
                    ) : (
                      <button
                        className="tap rounded-lg bg-border/50 px-2 py-1 text-xs font-medium"
                        onClick={() => act(async () => await supabase().rpc("set_member_role", { p_group: groupId, p_member: m.id, p_role: "member" }))}
                      >
                        Hạ VV
                      </button>
                    )}
                    <button
                      className="tap rounded-lg bg-red-500/10 px-2 py-1 text-xs font-medium text-red-500"
                      onClick={() => confirm(`Xóa ${m.display_name} khỏi nhóm? (chỉ được khi họ không còn nợ)`) && act(async () => await supabase().rpc("remove_member", { p_group: groupId, p_member: m.id }))}
                    >
                      <UserMinus size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      </Card>

      {/* Moi link / ma */}
      <Button className="w-full" onClick={() => setInviteSheet(true)}>
        <UserPlus size={16} /> Mời thành viên
      </Button>

      {/* Quan ly nhom */}
      {d.isOwner && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">Quản lý nhóm</h3>
          <OwnerTools data={d} groupId={groupId} />
        </Card>
      )}

      <InviteSheet open={inviteSheet} groupId={groupId} groupName={d.group?.name ?? ""} invites={d.invites} isOwner={d.isOwner} onClose={() => setInviteSheet(false)} onChanged={d.refresh} />
      <ProfileView userId={viewUser?.id ?? null} fallbackName={viewUser?.name} onClose={() => setViewUser(null)} />
    </div>
  );
}

function OwnerTools({ data: d, groupId }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData>; groupId: string }) {
  const others = d.members.filter((m) => m.id !== d.me?.id);
  const [target, setTarget] = useState("");

  async function transfer() {
    if (!target) return;
    if (!confirm("Chuyển quyền trưởng nhóm? Bạn sẽ thành thành viên.")) return;
    const supabase = createClient();
    const { error } = await supabase.rpc("transfer_ownership", { p_group: groupId, p_new_owner: target });
    if (error) alert(error.message);
    else d.refresh();
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">Chuyển quyền trưởng nhóm cho:</p>
      <div className="flex gap-2">
        <select value={target} onChange={(e) => setTarget(e.target.value)} className="flex-1 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
          <option value="">— Chọn thành viên —</option>
          {others.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
        </select>
        <Button variant="secondary" className="!px-4 !py-2 text-xs" onClick={transfer} disabled={!target}>Chuyển</Button>
      </div>
    </div>
  );
}

function InviteSheet({
  open, groupId, groupName, invites, isOwner, onClose, onChanged,
}: {
  open: boolean;
  groupId: string;
  groupName: string;
  invites: { id: string; code: string; expires_at: string; max_uses: number; uses: number; revoked_at: string | null; created_at: string }[];
  isOwner: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [hours, setHours] = useState("72");
  const [maxUses, setMaxUses] = useState("10");
  const [newCode, setNewCode] = useState("");
  const [error, setError] = useState("");
  const [qr, setQr] = useState("");

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function create() {
    setError("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("create_invite", {
      p_group: groupId,
      p_hours: parseInt(hours) || 72,
      p_max_uses: parseInt(maxUses) || 10,
    });
    if (error) { setError(error.message); return; }
    setNewCode(data);
    const url = `${origin}/invite/${data}`;
    QRCode.toDataURL(url, { width: 220, margin: 1 }).then(setQr).catch(() => {});
    onChanged();
  }

  async function revoke(code: string) {
    if (!confirm("Thu hồi mã mời này?")) return;
    const supabase = createClient();
    await supabase.rpc("revoke_invite", { p_code: code });
    if (newCode === code) { setNewCode(""); setQr(""); }
    onChanged();
  }

  async function share() {
    const url = `${origin}/invite/${newCode}`;
    const text = `Tham gia nhóm “${groupName}” trên Quản Lý Chi Tiêu: ${url} (mã: ${newCode})`;
    if (navigator.share) {
      try { await navigator.share({ title: `Nhóm ${groupName}`, text, url }); } catch { /* user huy */ }
    } else {
      await navigator.clipboard.writeText(text).catch(() => {});
      alert("Đã sao chép lời mời!");
    }
  }

  const activeInvites = invites.filter((i) => !i.revoked_at && new Date(i.expires_at) > new Date());

  return (
    <Sheet open={open} onClose={onClose} title="Mời thành viên">
      <div className="space-y-4">
        <p className="text-sm text-muted">Nhóm tối đa <b>10 người</b>. Tạo mã mời có hạn dùng, chia sẻ link qua Zalo/Messenger…</p>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Hạn dùng (giờ)</label>
            <Input inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Số lần dùng</label>
            <Input inputMode="numeric" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </div>
        </div>
        <Button variant="secondary" className="w-full" onClick={create}>
          <Ticket size={16} /> Tạo mã mời mới
        </Button>
        {error && <p className="text-sm text-red-500">{error}</p>}

        {newCode && (
          <Card className="border-accent/40 bg-accent/5 p-4 text-center">
            <p className="text-xs text-muted">Mã mời (còn hạn đến khi hết lượt/hạn giờ)</p>
            <p className="my-1 font-mono text-3xl font-extrabold tracking-widest text-accent">{newCode}</p>
            <p className="break-all text-xs text-muted">{origin}/invite/{newCode}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- QR data URL */}
            {qr && <img src={qr} alt="QR" className="mx-auto mt-3 w-44 rounded-lg" />}
            <div className="mt-3 flex gap-2">
              <Button className="flex-1 !py-2.5 text-sm" onClick={share}>
                <Share2 size={16} /> Chia sẻ
              </Button>
              <Button variant="secondary" className="flex-1 !py-2.5 text-sm" onClick={() => { navigator.clipboard.writeText(`${origin}/invite/${newCode}`); alert("Đã copy link!"); }}>
                <Link2 size={16} /> Copy link
              </Button>
            </div>
          </Card>
        )}

        {activeInvites.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Mã đang hiệu lực</p>
            <div className="space-y-1.5">
              {activeInvites.map((i) => (
                <div key={i.id} className="flex items-center justify-between rounded-xl bg-border/40 px-3 py-2 text-sm">
                  <div>
                    <span className="font-mono font-bold">{i.code}</span>
                    <span className="ml-2 text-xs text-muted">{i.uses}/{i.max_uses} lượt · hết hạn {new Date(i.expires_at).toLocaleString("vi-VN")}</span>
                  </div>
                  {isOwner && (
                    <button onClick={() => revoke(i.code)} className="tap text-red-500" title="Thu hồi">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-muted">Người được mời bấm link → đăng nhập → vào thẳng nhóm.</p>
      </div>
    </Sheet>
  );
}
