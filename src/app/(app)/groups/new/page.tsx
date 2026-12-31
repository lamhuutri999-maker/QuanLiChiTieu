"use client";

import { Button, Card, Input } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewGroupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    if (!name.trim()) { setError("Nhập tên nhóm"); return; }
    setSaving(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("create_group", { p_name: name.trim() });
    setSaving(false);
    if (error) { setError(error.message); return; }
    router.replace(`/groups/${data}`);
  }

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/groups" className="tap mb-3 inline-flex items-center gap-1 text-sm text-muted">
        <ArrowLeft size={16} /> Nhóm
      </Link>
      <h1 className="mb-4 text-xl font-extrabold">Tạo nhóm mới</h1>
      <Card className="p-5">
        <label className="mb-1 block text-sm font-medium text-muted">Tên nhóm</label>
        <Input placeholder="VD: Nhà trọ, Team đi Đà Lạt, Ăn trưa công ty" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        <p className="mt-3 text-xs text-muted">Tối đa 10 thành viên. Sau khi tạo, vào tab <b>Thành viên</b> để lấy link/mã mời.</p>
        <Button className="mt-4 w-full py-4" onClick={create} disabled={saving}>
          {saving ? "Đang tạo…" : "Tạo nhóm"}
        </Button>
      </Card>
    </div>
  );
}
