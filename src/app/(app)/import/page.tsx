"use client";

import { Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { CSV_TEMPLATE, downloadFile, parseTransactionsCsv, type TxImportRow } from "@/lib/csv";
import { formatVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { useFinance } from "@/lib/useFinance";
import { fmtDate } from "@/lib/utils";
import { AlertTriangle, Download, FileUp, Upload } from "lucide-react";
import { useRef, useState } from "react";

export default function ImportPage() {
  const { wallets, categories, loading } = useFinance();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<{ rows: TxImportRow[]; errors: { row: number; message: string }[] } | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setResult(null);
    setParsed(parseTransactionsCsv(text, categories, wallets));
  }

  async function doImport() {
    if (!parsed || parsed.rows.length === 0) return;
    setImporting(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setImporting(false); return; }
    // Insert theo chunk 200 dong
    let ok = 0;
    const CHUNK = 200;
    for (let i = 0; i < parsed.rows.length; i += CHUNK) {
      const chunk = parsed.rows.slice(i, i + CHUNK).map((r) => ({
        user_id: user.id,
        kind: r.kind,
        amount: r.amount,
        category_id: r.category_id,
        wallet_id: r.wallet_id,
        to_wallet_id: r.to_wallet_id,
        occurred_on: r.occurred_on,
        note: r.note,
      }));
      const { error } = await supabase.from("transactions").insert(chunk);
      if (error) {
        // fallback tung dong
        for (const row of chunk) {
          const { error: e2 } = await supabase.from("transactions").insert(row);
          if (!e2) ok++;
        }
      } else ok += chunk.length;
    }
    setImporting(false);
    setResult(`Đã nhập ${ok}/${parsed.rows.length} giao dịch.`);
    setParsed(null);
  }

  if (loading) return <div className="space-y-3"><Skeleton className="h-40 w-full" /></div>;

  const catName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "—";
  const walletName = (id: string | null) => wallets.find((w) => w.id === id)?.name ?? "—";

  return (
    <div className="space-y-4">
      <PageTitle>Nhập CSV</PageTitle>

      <Card className="p-4 text-sm text-muted">
        <p className="mb-2 font-semibold text-foreground">Định dạng cột (theo thứ tự):</p>
        <code className="block overflow-x-auto rounded-lg bg-border/50 p-2 text-xs">Ngay,Loai,So_tien,Danh_muc,Vi,Vi_den,Ghi_chu</code>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
          <li>Ngay: <b>dd/mm/yyyy</b> hoặc yyyy-mm-dd</li>
          <li>Loai: <b>Chi</b> / <b>Thu</b> / <b>Chuyen</b></li>
          <li>So_tien: số nguyên, có thể có dấu chấm (1.250.000)</li>
          <li>Danh_muc / Vi: khớp theo <b>tên</b> (không phân biệt hoa thường, dấu)</li>
          <li>Chỉ dòng <b>Chi</b>/<b>Thu</b> bắt buộc ví; <b>Chuyen</b> cần cả Vi_den</li>
        </ul>
      </Card>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => downloadFile("mau-nhap.csv", "﻿" + CSV_TEMPLATE, "text/csv")}>
          <Download size={16} /> Tải file mẫu
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => fileRef.current?.click()}>
          <FileUp size={16} /> Chọn file CSV
        </Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} />
      </div>

      {result && (
        <Card className="border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">{result}</Card>
      )}

      {parsed && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold">
            Xem trước: {parsed.rows.length} giao dịch hợp lệ
            {parsed.errors.length > 0 && <span className="text-amber-500"> · {parsed.errors.length} dòng lỗi</span>}
          </h3>

          {parsed.errors.length > 0 && (
            <div className="mb-3 max-h-32 space-y-1 overflow-y-auto rounded-xl bg-amber-500/10 p-2 text-xs text-amber-600 dark:text-amber-400">
              {parsed.errors.slice(0, 20).map((er, i) => (
                <p key={i} className="flex gap-1"><AlertTriangle size={12} className="mt-0.5 shrink-0" /> Dòng {er.row}: {er.message}</p>
              ))}
              {parsed.errors.length > 20 && <p>… và {parsed.errors.length - 20} lỗi khác</p>}
            </div>
          )}

          <div className="mb-3 max-h-64 space-y-1 overflow-y-auto">
            {parsed.rows.slice(0, 50).map((r) => (
              <div key={r.rowNum} className="flex items-center justify-between rounded-lg bg-border/40 px-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-xs text-muted">{fmtDate(r.occurred_on)} · </span>
                  {r.kind === "expense" ? "Chi" : r.kind === "income" ? "Thu" : "Chuyển"}
                  {" · "}{catName(r.category_id)} · {walletName(r.wallet_id)}
                  {r.to_wallet_id ? `→${walletName(r.to_wallet_id)}` : ""}
                </span>
                <span className={`ml-2 font-bold ${r.kind === "expense" ? "text-red-500" : "text-emerald-500"}`}>
                  {r.kind === "expense" ? "−" : "+"}{formatVND(r.amount)}
                </span>
              </div>
            ))}
            {parsed.rows.length > 50 && <p className="text-center text-xs text-muted">… và {parsed.rows.length - 50} dòng nữa</p>}
          </div>

          <Button className="w-full" onClick={doImport} disabled={importing || parsed.rows.length === 0}>
            <Upload size={16} /> {importing ? "Đang nhập…" : `Nhập ${parsed.rows.length} giao dịch`}
          </Button>
          <p className="mt-2 text-center text-xs text-muted">Dòng lỗi sẽ bị bỏ qua. Giao dịch nhập vào tab Giao dịch như bình thường.</p>
        </Card>
      )}

      {!parsed && !result && (
        <Card><EmptyState icon={<FileUp size={40} className="text-muted" />} title="Chưa có file" hint="Tải file mẫu, điền dữ liệu rồi chọn file CSV để nhập." /></Card>
      )}
    </div>
  );
}
