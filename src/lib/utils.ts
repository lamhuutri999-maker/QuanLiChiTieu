import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export const TX_KINDS = [
  { value: "expense", label: "Chi", color: "#ef4444" },
  { value: "income", label: "Thu", color: "#10b981" },
  { value: "transfer", label: "Chuyển", color: "#6366f1" },
] as const;

export const WALLET_TYPES = [
  { value: "cash", label: "Tiền mặt", icon: "banknote" },
  { value: "bank", label: "Ngân hàng", icon: "landmark" },
  { value: "ewallet", label: "Ví điện tử", icon: "smartphone" },
  { value: "saving", label: "Tiết kiệm", icon: "piggy-bank" },
] as const;

export function monthKey(d: Date = new Date()): string {
  // yyyy-mm theo mui gio Asia/Ho_Chi_Minh
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-");
  const months = ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6",
    "Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"];
  return `${months[Number(m) - 1]} ${y}`;
}

export function todayVN(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

/** dd/mm/yyyy tu yyyy-mm-dd */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
