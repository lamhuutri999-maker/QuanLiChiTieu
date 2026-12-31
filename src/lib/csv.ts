import { parseVND } from "./money";
import type { Category, Wallet } from "./types";

/** Parse CSV text -> mang cac dong (ho tro quote "..." va BOM). */
export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cur.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      cur.push(field); field = "";
      if (cur.some((c) => c.trim() !== "")) rows.push(cur);
      cur = [];
    } else field += ch;
  }
  cur.push(field);
  if (cur.some((c) => c.trim() !== "")) rows.push(cur);
  return rows;
}

export interface TxImportRow {
  rowNum: number;
  occurred_on: string; // yyyy-mm-dd
  kind: "expense" | "income" | "transfer";
  amount: number;
  category_id: string | null;
  wallet_id: string | null;
  to_wallet_id: string | null;
  note: string;
}

export interface CsvParseResult {
  rows: TxImportRow[];
  errors: { row: number; message: string }[];
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").trim();

function matchByName<T extends { name: string }>(list: T[], raw: string): T | null {
  const n = norm(raw);
  if (!n) return null;
  return list.find((x) => norm(x.name) === n) ?? list.find((x) => norm(x.name).includes(n) || n.includes(norm(x.name))) ?? null;
}

function parseDate(raw: string): string | null {
  const s = raw.trim();
  // dd/mm/yyyy hoac dd-mm-yyyy
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  // yyyy-mm-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return null;
}

function parseKind(raw: string): "expense" | "income" | "transfer" | null {
  const s = norm(raw);
  if (["chi", "expense", "x", "-"].includes(s)) return "expense";
  if (["thu", "income", "+"].includes(s)) return "income";
  if (["chuyen", "transfer", "ck"].includes(s)) return "transfer";
  return null;
}

/**
 * Doc CSV giao dich. Header goi y (khong phan biet hoa thuong, dau):
 * Ngay | Loai(Chi/Thu/Chuyen) | So_tien | Danh_muc | Vi | Vi_den | Ghi_chu
 * Cac cot tham khao theo vi tri; dong dau duoc dung lam header neu chua thay du lieu.
 */
export function parseTransactionsCsv(
  text: string,
  categories: Category[],
  wallets: Wallet[]
): CsvParseResult {
  const grid = parseCsvText(text);
  const rows: TxImportRow[] = [];
  const errors: { row: number; message: string }[] = [];
  if (grid.length === 0) return { rows, errors: [{ row: 0, message: "File trống" }] };

  // Bo header neu dong dau khong parse duoc ngay
  let start = 0;
  if (parseDate(grid[0][0] ?? "") === null && !/^\d{4}-\d{2}-\d{2}$/.test(grid[0][0] ?? "")) start = 1;

  const expenseCats = categories.filter((c) => c.kind === "expense");
  const incomeCats = categories.filter((c) => c.kind === "income");

  for (let i = start; i < grid.length; i++) {
    const cols = grid[i];
    const rowNum = i + 1;
    const date = parseDate(cols[0] ?? "");
    const kind = parseKind(cols[1] ?? "");
    const amount = parseVND(cols[2] ?? "");
    if (!date) { errors.push({ row: rowNum, message: "Sai định dạng ngày (dùng dd/mm/yyyy)" }); continue; }
    if (!kind) { errors.push({ row: rowNum, message: "Loại phải là Chi/Thu/Chuyen" }); continue; }
    if (amount === null || amount <= 0) { errors.push({ row: rowNum, message: "Số tiền không hợp lệ" }); continue; }

    let category_id: string | null = null;
    if (kind !== "transfer") {
      const catRaw = cols[3] ?? "";
      const pool = kind === "expense" ? expenseCats : incomeCats;
      const cat = catRaw ? matchByName(pool, catRaw) : null;
      category_id = cat?.id ?? null;
    }

    const wallet = matchByName(wallets, cols[4] ?? "");
    const toWallet = kind === "transfer" ? matchByName(wallets, cols[5] ?? "") : null;
    if (!wallet) { errors.push({ row: rowNum, message: `Không tìm thấy ví "${cols[4] ?? ""}"` }); continue; }
    if (kind === "transfer" && (!toWallet || toWallet.id === wallet.id)) {
      errors.push({ row: rowNum, message: "Chuyển tiền cần ví đến khác ví đi" });
      continue;
    }

    rows.push({
      rowNum,
      occurred_on: date,
      kind,
      amount,
      category_id,
      wallet_id: wallet.id,
      to_wallet_id: kind === "transfer" ? toWallet!.id : null,
      note: (cols[6] ?? cols[5] ?? "").trim(),
    });
  }
  return { rows, errors };
}

export const CSV_TEMPLATE = `Ngay,Loai,So_tien,Danh_muc,Vi,Vi_den,Ghi_chu
28/12/2025,Chi,125000,An uong,Tien mat,,Com trua
28/12/2025,Thu,5000000,Luong,Ngân hàng,,Lương T12
29/12/2025,Chuyen,200000,,Tien mat,Ví điện tử,Nap ví
`;

export function downloadFile(filename: string, content: string | Blob, mime = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
