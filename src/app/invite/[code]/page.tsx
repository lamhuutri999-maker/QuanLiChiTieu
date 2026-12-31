"use client";

import { Button, Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Users } from "lucide-react";

export default function InvitePage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ready" | "error" | "done">("loading");
  const [joining, setJoining] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [memberCount, setMemberCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace(`/login?next=/invite/${code}`);
        return;
      }
      // xem truoc nhom qua RPC (RLS chan doc invite_codes voi nguoi ngoai)
      const { data } = await supabase.rpc("invite_info", { p_code: code.toUpperCase() });
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.group_name) {
        setGroupName(row.group_name);
        setMemberCount(row.member_count ?? 0);
      }
      setState("ready");
    })();
  }, [code, router]);

  async function join() {
    setJoining(true);
    setError("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("join_group", { p_code: code.toUpperCase() });
    setJoining(false);
    if (error) {
      setError(error.message);
      setState("error");
      return;
    }
    setState("done");
    setTimeout(() => router.replace(`/groups/${data}`), 800);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <Card className="w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-accent text-white">
          <Users size={26} />
        </div>
        {state === "loading" && <p className="text-sm text-muted">Đang kiểm tra lời mời…</p>}
        {(state === "ready" || state === "error") && (
          <>
            <h1 className="text-lg font-bold">{groupName ? `Tham gia “${groupName}”` : "Lời mời nhóm"}</h1>
            <p className="mt-1 text-sm text-muted">Mã: <b className="font-mono">{code.toUpperCase()}</b>{memberCount ? ` · ${memberCount}/10 người` : ""}</p>
            {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
            <Button className="mt-4 w-full" onClick={join} disabled={joining}>
              {joining ? "Đang tham gia…" : "Tham gia nhóm"}
            </Button>
          </>
        )}
        {state === "done" && <p className="text-sm font-semibold text-emerald-500">Đã tham gia! Đang chuyển…</p>}
      </Card>
    </main>
  );
}
