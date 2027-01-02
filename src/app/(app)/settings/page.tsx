"use client";

import { Button, Card, Input, MoneyInput, Select, Sheet, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import type { Category, Wallet, WalletType } from "@/lib/types";
import { useFinance } from "@/lib/useFinance";
import { monthKey, WALLET_TYPES } from "@/lib/utils";
import {
  CalendarClock, Dog, Download, FileSpreadsheet, FileText, HandCoins, Moon, PiggyBank, Pencil, Plus,
  Snowflake, Sparkles, Sun, Trash2, Upload, Wallet as WalletIcon, LogOut,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { CategoryForm as SharedCategoryForm, DeleteCategoryDialog } from "@/components/CategoryForm";
import { ProfileEditor } from "@/components/ProfileEditor";
import { removeAllProfileImages } from "@/lib/profile";

export default function SettingsPage() {
  const { profile, wallets, categories, transactions, budgets, loading, refresh } = useFinance();
  const router = useRouter();

  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [themeColor, setThemeColor] = useState<"tim" | "la" | "bien" | "sakura" | "rungthu" | "winter">("tim");
  const [glass, setGlass] = useState(false);
  const [fxKind, setFxKind] = useState<"off" | "snow" | "leaves" | "rain" | "sakura">("off");
  const [fxLevel, setFxLevel] = useState<"low" | "med" | "high">("med");
  const [doggo, setDoggo] = useState(false);
  const [walletSheet, setWalletSheet] = useState<Wallet | "new" | null>(null);
  const [catSheet, setCatSheet] = useState(false);
  const [catTab, setCatTab] = useState<"expense" | "income">("expense");
  const [catEdit, setCatEdit] = useState<Category | null>(null);
  const [catDelete, setCatDelete] = useState<Category | null>(null);
  const [budgetSheet, setBudgetSheet] = useState(false);
  const [installEvt, setInstallEvt] = useState<{ prompt: () => void } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dong bo theme tu DOM sau hydration
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    const tc = document.documentElement.dataset.themeColor;
    if (tc === "la" || tc === "bien" || tc === "tim" || tc === "sakura" || tc === "rungthu" || tc === "winter") setThemeColor(tc);
    setGlass(document.documentElement.hasAttribute("data-glass"));
    const fk = document.documentElement.getAttribute("data-seasonal");
    if (fk === "snow" || fk === "leaves" || fk === "rain" || fk === "sakura") setFxKind(fk);
    const fl = document.documentElement.getAttribute("data-fx-level");
    if (fl === "low" || fl === "high" || fl === "med") setFxLevel(fl);
    setDoggo(localStorage.getItem("doggo") === "1");
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as unknown as { prompt: () => void });
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  }

  function pickThemeColor(c: "tim" | "la" | "bien" | "sakura" | "rungthu" | "winter") {
    setThemeColor(c);
    document.documentElement.setAttribute("data-theme-color", c);
    localStorage.setItem("theme-color", c);
  }

  function toggleGlass() {
    const next = !glass;
    setGlass(next);
    if (next) {
      document.documentElement.setAttribute("data-glass", "on");
      localStorage.setItem("glass", "on");
    } else {
      document.documentElement.removeAttribute("data-glass");
      localStorage.removeItem("glass");
    }
  }

  function applySeasonal(kind: "off" | "snow" | "leaves" | "rain" | "sakura", level: "low" | "med" | "high") {
    setFxKind(kind);
    setFxLevel(level);
    const el = document.documentElement;
    if (kind === "off") el.removeAttribute("data-seasonal");
    else el.setAttribute("data-seasonal", kind);
    el.setAttribute("data-fx-level", level);
    if (kind === "off") localStorage.removeItem("seasonal");
    else localStorage.setItem("seasonal", kind);
    localStorage.setItem("seasonal-level", level);
    window.dispatchEvent(new Event("seasonal-fx"));
  }

  function toggleDoggo() {
    const next = !doggo;
    setDoggo(next);
    if (next) localStorage.setItem("doggo", "1");
    else localStorage.removeItem("doggo");
    window.dispatchEvent(new Event("doggo:change"));
  }

  function txRows(): string[][] {
    return transactions.map((t) => {
      const cat = categories.find((c) => c.id === t.category_id)?.name ?? "";
      const w = wallets.find((x) => x.id === t.wallet_id)?.name ?? "";
      const wTo = t.to_wallet_id ? (wallets.find((x) => x.id === t.to_wallet_id)?.name ?? "") : "";
      const kind = t.kind === "expense" ? "Chi" : t.kind === "income" ? "Thu" : "Chuyển";
      return [t.occurred_on.split("-").reverse().join("/"), kind, String(t.amount), cat, w, wTo, t.note];
    });
  }

  async function exportCSV() {
    const header = "Ngay,Loai,So_tien,Danh_muc,Vi,Vi_den,Ghi_chu\n";
    const rows = txRows().map((r) =>
      `${r[0]},${r[1]},${r[2]},${r[3]},${r[4]},${r[5]},"${(r[6] ?? "").replace(/"/g, '""')}"`
    ).join("\n");
    const blob = new Blob(["﻿" + header + rows], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `chi-tieu-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportExcel() {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const head = ["Ngày", "Loại", "Số tiền", "Danh mục", "Ví", "Ví đến", "Ghi chú"];
    const body = txRows().map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${body}</table></body></html>`;
    const blob = new Blob(["﻿" + html], { type: "application/vnd.ms-excel;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `chi-tieu-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportPDF() {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const head = ["Ngày", "Loại", "Số tiền", "Danh mục", "Ví", "Ghi chú"];
    const body = txRows().map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td style="text-align:right">${esc(r[2])}</td><td>${esc(r[3])}</td><td>${esc(r[4])}</td><td>${esc(r[6] ?? "")}</td></tr>`).join("");
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    w.document.write(`<html><head><meta charset="utf-8"><title>Báo cáo chi tiêu</title>
      <style>body{font-family:sans-serif;padding:24px}h1{font-size:18px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}th{background:#f3f4f6}@media print{button{display:none}}</style></head><body>
      <h1>Báo cáo chi tiêu — ${new Date().toLocaleDateString("vi-VN")}</h1>
      <p>Tổng ${transactions.length} giao dịch</p>
      <table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${body}</table>
      <script>window.onload=()=>{window.print()}<\/script></body></html>`);
    w.document.close();
  }

  async function deleteAllData() {
    if (!confirm("Xóa TOÀN BỘ giao dịch, ví, ngân sách, khoản định kỳ, mục tiêu, sổ vay/cho vay? Không thể hoàn tác.")) return;
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("budgets").delete().eq("user_id", user.id);
    await supabase.from("transactions").delete().eq("user_id", user.id);
    await supabase.from("wallets").delete().eq("user_id", user.id);
    await supabase.from("categories").delete().eq("user_id", user.id);
    await supabase.from("recurring_rules").delete().eq("user_id", user.id);
    await supabase.from("savings_goals").delete().eq("user_id", user.id);
    await supabase.from("ledger_payments").delete().eq("user_id", user.id);
    await supabase.from("debt_ledger").delete().eq("user_id", user.id);
    // Xoa ca anh ho so trong bucket avatars + reset truong ho so
    await removeAllProfileImages(user.id);
    await supabase.from("profiles").update({
      display_name: "", avatar_url: null, cover_url: null, quote: "", about: "",
    }).eq("id", user.id);
    refresh();
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const customCats = categories.filter((c) => !c.is_system);
  const tabCats = customCats.filter((c) => c.kind === catTab);
  const mk = monthKey();

  if (loading) return <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>;

  const SETTINGS_NAV = [
    { id: "profile", label: "Hồ sơ" },
    { id: "theme", label: "Giao diện" },
    { id: "app", label: "Ứng dụng" },
    { id: "tools", label: "Tiện ích" },
    { id: "wallets", label: "Ví" },
    { id: "categories", label: "Danh mục" },
    { id: "budgets", label: "Ngân sách" },
    { id: "data", label: "Dữ liệu" },
  ];

  return (
    <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
      {/* Menu trai tren desktop */}
      <aside className="hidden lg:block">
        <div className="sticky top-4 space-y-0.5">
          <p className="px-3 pb-2 text-xs font-bold uppercase tracking-wide text-muted">Cài đặt</p>
          {SETTINGS_NAV.map((s) => (
            <a key={s.id} href={`#${s.id}`}
              className="tap block rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border/50 hover:text-foreground">
              {s.label}
            </a>
          ))}
        </div>
      </aside>

      <div className="min-w-0 space-y-5">
      <PageTitle>Cài đặt</PageTitle>

      {/* Ho so */}
      <div id="profile" className="scroll-mt-20"><Card className="p-4">
        <h3 className="mb-3 font-bold">Hồ sơ</h3>
        <ProfileEditor profile={profile} onSaved={refresh} />
      </Card></div>

      {/* Giao dien */}
      <div id="theme" className="scroll-mt-20"><Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold">
            {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />} Giao diện
          </div>
          <button onClick={toggleTheme} className="tap relative h-7 w-12 rounded-full bg-border" aria-label="Đổi giao diện">
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${theme === "dark" ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>

        {/* Chon mau chu dao */}
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium text-muted">Màu chủ đạo</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {([
              { value: "tim", label: "Tím", sw: "swatch-tim" },
              { value: "la", label: "Lá", sw: "swatch-la" },
              { value: "bien", label: "Biển", sw: "swatch-bien" },
              { value: "sakura", label: "Sakura", sw: "swatch-sakura" },
              { value: "rungthu", label: "Rừng Thu", sw: "swatch-rungthu" },
              { value: "winter", label: "Mùa Đông", sw: "swatch-winter" },
            ] as const).map((t) => (
              <button key={t.value} type="button" onClick={() => pickThemeColor(t.value)}
                className={`tap swatch ${t.sw} rounded-xl p-1.5 text-left transition-all ${themeColor === t.value ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : "opacity-80 hover:opacity-100"}`}
                aria-pressed={themeColor === t.value}>
                <span className="sw-page block rounded-lg p-1.5">
                  <span className="sw-card-box mb-1 flex items-center gap-1 rounded-md px-1.5 py-1">
                    <span className="sw-dot-a h-2 w-2 rounded-full" />
                    <span className="sw-bar h-1.5 flex-1 rounded-full" />
                  </span>
                  <span className="sw-card-box flex items-center gap-1 rounded-md px-1.5 py-1">
                    <span className="sw-dot-a2 h-2 w-2 rounded-full" />
                    <span className="sw-dot-a h-1.5 w-4 rounded-full" />
                  </span>
                </span>
                <span className={`mt-1 block text-center text-xs font-semibold ${themeColor === t.value ? "text-accent" : "text-muted"}`}>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Cong tac Liquid Glass — doc lap voi theme mau va sang/toi */}
        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-accent" />
            <div>
              <p className="text-sm font-bold">Liquid Glass</p>
              <p className="text-xs text-muted">Kính mờ kiểu iPhone — không đổi theme màu hay sáng/tối</p>
            </div>
          </div>
          <button onClick={toggleGlass} className="tap relative h-7 w-12 rounded-full bg-border" aria-label="Bật/tắt Liquid Glass" aria-pressed={glass}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${glass ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>

        {/* Hieu ung mua — doc lap voi theme mau, sang/toi, Liquid Glass */}
        <div className="mt-4 border-t border-border/60 pt-4">
          <div className="flex items-center gap-2">
            <Snowflake size={18} className="text-accent" />
            <div className="flex-1">
              <p className="text-sm font-bold">Hiệu ứng mùa</p>
              <p className="text-xs text-muted">Tuyết rơi / lá mùa thu — tự tắt khi máy bật giảm chuyển động</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Select value={fxKind} onChange={(e) => applySeasonal(e.target.value as "off" | "snow" | "leaves", fxLevel)} aria-label="Chọn hiệu ứng">
              <option value="off">Tắt</option>
              <option value="snow">❄ Tuyết rơi</option>
              <option value="leaves">🍂 Lá mùa thu</option>
              <option value="rain">🌧 Mưa rơi</option>
              <option value="sakura">🌸 Hoa anh đào</option>
            </Select>
            <Select value={fxLevel} onChange={(e) => applySeasonal(fxKind, e.target.value as "low" | "med" | "high")}
              disabled={fxKind === "off"} aria-label="Mức độ">
              <option value="low">Ít</option>
              <option value="med">Vừa</option>
              <option value="high">Nhiều</option>
            </Select>
          </div>
        </div>

        {/* Cho vang — doc lap voi hieu ung mua */}
        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4">
          <div className="flex items-center gap-2">
            <Dog size={18} className="text-accent" />
            <div>
              <p className="text-sm font-bold">Chó vàng</p>
              <p className="text-xs text-muted">Bạn đồng hành đi lại trên các nút — tự tắt khi máy bật giảm chuyển động</p>
            </div>
          </div>
          <button onClick={toggleDoggo} className="tap relative h-7 w-12 rounded-full bg-border" aria-label="Bật/tắt Chó vàng" aria-pressed={doggo}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${doggo ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>
      </Card></div>

      {/* Cai dat ung dung */}
      <div id="app" className="scroll-mt-20"><Card className="p-4">
        <h3 className="mb-2 font-bold">Ứng dụng</h3>
        {installEvt && (
          <Button variant="secondary" className="mb-2 w-full" onClick={async () => { installEvt.prompt(); setInstallEvt(null); }}>
            📲 Cài đặt ra màn hình chính
          </Button>
        )}
        <InstallGuide />
      </Card></div>

      {/* Tien ich */}
      <div id="tools" className="scroll-mt-20"><Card className="p-4">
        <h3 className="mb-2 font-bold">Tiện ích</h3>
        <div className="grid grid-cols-2 gap-2">
          {[
            { href: "/recurring", icon: CalendarClock, label: "Khoản định kỳ" },
            { href: "/goals", icon: PiggyBank, label: "Mục tiêu tiết kiệm" },
            { href: "/ledger", icon: HandCoins, label: "Sổ vay/cho vay" },
            { href: "/import", icon: Upload, label: "Nhập CSV" },
          ].map((l) => (
            <Link key={l.href} href={l.href}
              className="tap flex items-center gap-2.5 rounded-xl border border-border px-3 py-3 text-sm font-medium transition-colors hover:border-accent/50">
              <l.icon size={18} className="text-accent" /> {l.label}
            </Link>
          ))}
        </div>
      </Card></div>

      {/* Vi */}
      <div id="wallets" className="scroll-mt-20"><Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">Ví của tôi</h3>
          <button onClick={() => setWalletSheet("new")} className="tap flex items-center gap-1 text-sm font-semibold text-accent">
            <Plus size={16} /> Thêm ví
          </button>
        </div>
        <div className="space-y-2">
          {wallets.map((w) => (
            <button key={w.id} onClick={() => setWalletSheet(w)} className="tap flex w-full items-center justify-between rounded-xl border border-border px-3 py-2.5 text-left">
              <span className="flex items-center gap-2 text-sm font-medium">
                <WalletIcon size={16} className="text-muted" /> {w.name}
                <span className="text-xs text-muted">({WALLET_TYPES.find((t) => t.value === w.type)?.label})</span>
              </span>
              <span className="text-sm font-bold">{formatVND(w.opening_balance)}</span>
            </button>
          ))}
          {wallets.length === 0 && <p className="text-sm text-muted">Chưa có ví — hãy tạo ví đầu tiên.</p>}
        </div>
      </Card></div>

      {/* Danh muc */}
      <div id="categories" className="scroll-mt-20"><Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">Danh mục tùy chỉnh</h3>
          <button onClick={() => setCatSheet(true)} className="tap flex items-center gap-1 text-sm font-semibold text-accent">
            <Plus size={16} /> Thêm
          </button>
        </div>
        <div className="mb-2 flex gap-1.5">
          {([["expense", "Khoản chi"], ["income", "Khoản thu"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setCatTab(k)}
              className={`tap rounded-full px-3 py-1.5 text-xs font-medium ${catTab === k ? "bg-accent-solid text-white" : "bg-border/50 text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="space-y-1">
          {tabCats.map((c) => (
            <div key={c.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2">
              <CategoryIcon name={c.icon} size={16} color={c.color} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
              <button onClick={() => setCatEdit(c)} className="tap rounded-lg bg-border/50 p-1.5 text-muted hover:text-foreground" title="Sửa" aria-label={`Sửa ${c.name}`}>
                <Pencil size={14} />
              </button>
              <button onClick={() => setCatDelete(c)} className="tap rounded-lg bg-red-500/10 p-1.5 text-red-500" title="Xóa" aria-label={`Xóa ${c.name}`}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {tabCats.length === 0 && <p className="px-2 py-3 text-sm text-muted">Chưa có danh mục {catTab === "expense" ? "chi" : "thu"} tự tạo.</p>}
        </div>
      </Card></div>

      {/* Ngan sach */}
      <div id="budgets" className="scroll-mt-20"><Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">Ngân sách {monthLabelLocal(mk)}</h3>
          <button onClick={() => setBudgetSheet(true)} className="tap flex items-center gap-1 text-sm font-semibold text-accent">
            <Plus size={16} /> Đặt ngân sách
          </button>
        </div>
        <div className="space-y-1.5">
          {budgets.filter((b) => b.month.startsWith(mk)).map((b) => {
            const cat = categories.find((c) => c.id === b.category_id);
            return (
              <div key={b.id} className="flex justify-between text-sm">
                <span>{cat?.name ?? "Tổng chi"}</span>
                <span className="font-semibold">{formatVND(b.amount)}</span>
              </div>
            );
          })}
          {budgets.filter((b) => b.month.startsWith(mk)).length === 0 && (
            <p className="text-sm text-muted">Chưa đặt ngân sách tháng này.</p>
          )}
        </div>
      </Card></div>

      {/* Du lieu */}
      <div id="data" className="scroll-mt-20"><Card className="p-4">
        <h3 className="mb-2 font-bold">Dữ liệu</h3>
        <div className="space-y-2">
          <Button variant="secondary" className="w-full justify-start" onClick={exportCSV}>
            <Download size={16} /> Xuất CSV ({transactions.length} giao dịch)
          </Button>
          <Button variant="secondary" className="w-full justify-start" onClick={exportExcel}>
            <FileSpreadsheet size={16} /> Xuất Excel (.xls)
          </Button>
          <Button variant="secondary" className="w-full justify-start" onClick={exportPDF}>
            <FileText size={16} /> Xuất PDF (qua hộp thoại in)
          </Button>
          <Button variant="danger" className="w-full justify-start" onClick={deleteAllData}>
            <Trash2 size={16} /> Xóa toàn bộ dữ liệu của tôi
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">Riêng tư: dữ liệu chỉ bạn thấy (Row Level Security). Ảnh hóa đơn lưu riêng tư.</p>
      </Card></div>

      <Button variant="ghost" className="w-full text-red-500" onClick={signOut}>
        <LogOut size={16} /> Đăng xuất
      </Button>

      {/* Sheets */}
      <WalletSheet open={!!walletSheet} wallet={walletSheet === "new" ? null : walletSheet} onClose={() => setWalletSheet(null)} onSaved={refresh} />
      <CategorySheet open={catSheet} categories={categories} defaultKind={catTab} onClose={() => setCatSheet(false)} onSaved={refresh} />
      <Sheet open={!!catEdit} onClose={() => setCatEdit(null)} title="Sửa danh mục">
        {catEdit && (
          <SharedCategoryForm
            key={catEdit.id}
            categories={categories}
            category={catEdit}
            onSaved={() => { setCatEdit(null); refresh(); }}
          />
        )}
      </Sheet>
      <DeleteCategoryDialog
        category={catDelete}
        categories={categories}
        onClose={() => setCatDelete(null)}
        onDeleted={() => refresh()}
      />
      <BudgetSheet open={budgetSheet} categories={categories} budgets={budgets} onClose={() => setBudgetSheet(false)} onSaved={refresh} />
      </div>
    </div>
  );
}

function monthLabelLocal(mk: string) {
  const [y, m] = mk.split("-");
  const months = ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6","Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"];
  return `${months[Number(m) - 1]} ${y}`;
}

function InstallGuide() {
  const [open, setOpen] = useState(false);
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isIOS = /iPhone|iPad|iPod/.test(ua);
  const isAndroid = /Android/.test(ua);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="tap text-sm text-accent">Hướng dẫn cài đặt {isIOS ? "(iPhone)" : isAndroid ? "(Android)" : ""}</button>
      {open && (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
          {isIOS ? (
            <>
              <li>Mở app trong Safari (Chrome iOS cũng được).</li>
              <li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên ở thanh dưới).</li>
              <li>Chọn <b>“Thêm vào MH chính”</b> → <b>Thêm</b>.</li>
            </>
          ) : isAndroid ? (
            <>
              <li>Mở app trong Chrome.</li>
              <li>Bấm menu <b>⋮</b> → <b>Cài đặt ứng dụng</b> (hoặc “Thêm vào màn hình chính”).</li>
              <li>Bấm <b>Cài đặt</b>.</li>
            </>
          ) : (
            <li>Trên Chrome/Edge máy tính: mở menu → “Cài đặt Quản Lý Chi Tiêu”.</li>
          )}
        </ol>
      )}
    </div>
  );
}

function WalletSheet({ open, wallet, onClose, onSaved }: { open: boolean; wallet: Wallet | null; onClose: () => void; onSaved: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={wallet ? "Sửa ví" : "Thêm ví"}>
      {/* Form mount moi moi lan mo -> state tu khoi tao tu props, khong can effect reset */}
      <WalletForm key={wallet?.id ?? "new"} wallet={wallet} onClose={onClose} onSaved={onSaved} />
    </Sheet>
  );
}

function WalletForm({ wallet, onClose, onSaved }: { wallet: Wallet | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(wallet?.name ?? "");
  const [type, setType] = useState<WalletType>(wallet?.type ?? "cash");
  const [balance, setBalance] = useState(wallet ? String(wallet.opening_balance) : "0");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) { setError("Nhập tên ví"); return; }
    const bal = parseVND(balance) ?? 0;
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (wallet) {
      await supabase.from("wallets").update({ name: name.trim(), type, opening_balance: bal }).eq("id", wallet.id);
    } else {
      await supabase.from("wallets").insert({ user_id: user.id, name: name.trim(), type, opening_balance: bal });
    }
    setSaving(false);
    onSaved();
    onClose();
  }

  async function archive() {
    if (!wallet || !confirm(`Lưu trữ ví "${wallet.name}"? Lịch sử giao dịch được giữ nguyên.`)) return;
    const supabase = createClient();
    await supabase.from("wallets").update({ archived_at: new Date().toISOString() }).eq("id", wallet.id);
    onSaved();
    onClose();
  }

  return (
    <div className="space-y-4">
        <Input placeholder="Tên ví (VD: Tiền mặt, MB Bank)" value={name} onChange={(e) => setName(e.target.value)} />
        <Select value={type} onChange={(e) => setType(e.target.value as WalletType)}>
          {WALLET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Số dư đầu kỳ (₫)</label>
          <MoneyInput value={balance} onChange={setBalance} />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Lưu"}</Button>
        {wallet && (
          <Button variant="danger" className="w-full" onClick={archive}>Lưu trữ ví này</Button>
        )}
    </div>
  );
}

function CategorySheet({ open, categories, defaultKind, onClose, onSaved }: { open: boolean; categories: Category[]; defaultKind: "expense" | "income"; onClose: () => void; onSaved: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Thêm danh mục">
      <SharedCategoryForm key={defaultKind} categories={categories} defaultKind={defaultKind} onClose={onClose} onSaved={() => onSaved()} />
    </Sheet>
  );
}

function BudgetSheet({ open, categories, budgets, onClose, onSaved }: { open: boolean; categories: Category[]; budgets: ReturnType<typeof useFinance>["budgets"]; onClose: () => void; onSaved: () => void }) {
  const [catId, setCatId] = useState(""); // "" = tổng
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const mk = monthKey();
  const monthDate = `${mk}-01`;
  const expenseCats = categories.filter((c) => c.kind === "expense");

  async function save() {
    const amt = parseVND(amount);
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    // Unique index dung bieu thuc coalesce -> upsert onConflict khong match;
    // xoa ban cu cung (thang, danh muc) roi insert.
    let del = supabase.from("budgets").delete().eq("user_id", user.id).eq("month", monthDate);
    del = catId ? del.eq("category_id", catId) : del.is("category_id", null);
    await del;
    await supabase.from("budgets").insert({ user_id: user.id, month: monthDate, category_id: catId || null, amount: amt });
    onSaved();
    onClose();
    setAmount("");
  }

  async function remove(id: string) {
    const supabase = createClient();
    await supabase.from("budgets").delete().eq("id", id);
    onSaved();
  }

  const current = budgets.filter((b) => b.month.startsWith(mk));

  return (
    <Sheet open={open} onClose={onClose} title={`Ngân sách ${monthLabelLocal(mk)}`}>
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Danh mục</label>
          <Select value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">Tổng chi tháng</option>
            {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Số tiền (₫)</label>
          <MoneyInput placeholder="0" value={amount} onChange={setAmount} />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <Button className="w-full" onClick={save}>Lưu ngân sách</Button>

        {current.length > 0 && (
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-sm font-semibold text-muted">Đã đặt:</p>
            {current.map((b) => (
              <div key={b.id} className="mb-1.5 flex items-center justify-between rounded-lg bg-border/40 px-3 py-2 text-sm">
                <span>{categories.find((c) => c.id === b.category_id)?.name ?? "Tổng chi"}</span>
                <span className="flex items-center gap-2">
                  <b>{formatVND(b.amount)}</b>
                  <button onClick={() => remove(b.id)} className="text-red-500"><Trash2 size={15} /></button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
