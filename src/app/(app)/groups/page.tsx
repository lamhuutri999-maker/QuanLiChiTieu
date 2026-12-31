"use client";

import { Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { FadeIn, PageTitle } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { GroupInfo } from "@/lib/group";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, Users, Ticket } from "lucide-react";
import Link from "next/link";

interface GroupWithRole extends GroupInfo {
  my_role: string;
  member_count: number;
}

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: memberships } = await supabase
      .from("group_members")
      .select("group_id, role")
      .eq("user_id", user.id)
      .is("left_at", null);
    if (!memberships?.length) {
      setGroups([]);
      setLoading(false);
      return;
    }
    const ids = memberships.map((m) => m.group_id);
    const [{ data: gs }, { data: counts }] = await Promise.all([
      supabase.from("groups").select("*").in("id", ids),
      supabase.from("group_members").select("group_id").in("group_id", ids).is("left_at", null),
    ]);
    const countMap = new Map<string, number>();
    for (const c of counts ?? []) countMap.set(c.group_id, (countMap.get(c.group_id) ?? 0) + 1);
    const roleMap = new Map(memberships.map((m) => [m.group_id, m.role]));
    setGroups(
      (gs ?? []).map((g) => ({
        ...g,
        my_role: roleMap.get(g.id) ?? "member",
        member_count: countMap.get(g.id) ?? 0,
      }))
    );
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  async function join() {
    setError("");
    if (!code.trim()) return;
    setJoining(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("join_group", { p_code: code.trim() });
    setJoining(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push(`/groups/${data}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageTitle>Nhóm</PageTitle>
        <Link href="/groups/new" className="tap flex items-center gap-1 rounded-xl bg-gradient-accent px-3 py-2 text-sm font-semibold text-white">
          <Plus size={16} /> Tạo nhóm
        </Link>
      </div>

      {/* Nhap ma moi */}
      <FadeIn>
        <Card className="p-4">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Ticket size={16} className="text-accent" /> Vào nhóm bằng mã mời
          </p>
          <div className="flex gap-2">
            <Input
              className="font-mono uppercase"
              placeholder="Nhập mã (VD: A1B2C3D4)"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={8}
            />
            <Button onClick={join} disabled={joining || code.trim().length < 4} className="shrink-0 px-5">
              {joining ? "…" : "Vào"}
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        </Card>
      </FadeIn>

      {loading ? (
        <div className="space-y-2">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={40} className="text-muted" />}
            title="Bạn chưa ở nhóm nào"
            hint="Tạo nhóm mới hoặc nhập mã mời từ bạn bè (tối đa 10 người/nhóm)."
          />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
        {groups.map((g, i) => (
          <motion.div key={g.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Link href={`/groups/${g.id}`}>
              <Card className="tap p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold">{g.name}</p>
                    <p className="text-xs text-muted">
                      {g.member_count}/10 thành viên · {g.my_role === "owner" ? "Trưởng nhóm" : "Thành viên"}
                    </p>
                  </div>
                  <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">Mở →</span>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
        </div>
      )}
    </div>
  );
}
