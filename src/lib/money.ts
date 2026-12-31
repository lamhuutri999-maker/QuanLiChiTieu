// Tất cả tiền đều là số nguyên VND (bigint an toàn trong JS number tới ~9e15).
// Tuyệt đối không dùng float cho tiền.

export function formatVND(amount: number | bigint): string {
  const n = typeof amount === "bigint" ? Number(amount) : amount;
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(n))} ₫`;
}

export function formatSignedVND(amount: number): string {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatVND(Math.abs(amount))}`;
}

/** Parse chuỗi người dùng nhập ("1.250.000", "1250000", "1,250,000") → integer VND. */
export function parseVND(input: string): number | null {
  const cleaned = input.replace(/[\s₫đ]/gi, "");
  // Chấp nhận dấu chấm/phẩy làm phân tách nghìn nếu mỗi nhóm 3 chữ số ở cuối
  let digits: string;
  if (/^[\d.,]+$/.test(cleaned)) {
    const parts = cleaned.split(/[.,]/);
    if (parts.length > 1) {
      const last = parts[parts.length - 1];
      if (parts.slice(0, -1).every((p) => p.length === 3) && last.length === 3) {
        digits = parts.join("");
      } else if (parts.slice(0, -1).every((p) => p.length === 3) && last.length <= 2) {
        // "1.250.00" không hợp lệ -> coi là lỗi, fallback join cũng sai; trả null
        return null;
      } else {
        digits = parts.join("");
      }
    } else {
      digits = cleaned;
    }
  } else {
    return null;
  }
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  if (!Number.isSafeInteger(n) || n < 0) return null;
  return n;
}

/**
 * Chia `total` thành `n` phần nguyên, tổng các phần === total.
 * Phần dư (total % n) được phân bổ +1 cho `n` người đầu tiên
 * (theo thứ tự mảng — thứ tự cố định do caller quyết định, vd sắp theo id).
 */
export function splitAmount(total: number, n: number): number[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error("total phải là số nguyên >= 0");
  if (!Number.isInteger(n) || n <= 0) throw new Error("n phải là số nguyên > 0");
  const base = Math.floor(total / n);
  const rem = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

/**
 * Chia theo tỷ lệ (phần trăm hoặc trọng số), đảm bảo tổng === total.
 * weights[i] tương ứng shares[i]; phần dư phân theo thứ tự index tăng dần
 * sau khi sắp theo phần lẻ lớn nhất? -> Để deterministic: phân dư cho
 * các index có phần lẻ lớn hơn, theo thứ tự index gốc.
 */
export function splitByWeights(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error("Tổng trọng số phải > 0");
  if (!Number.isSafeInteger(total) || total < 0) throw new Error("total phải là số nguyên >= 0");

  const raw = weights.map((w) => (total * w) / sum);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = total - floors.reduce((a, b) => a + b, 0);
  // Phân dư cho phần lẻ lớn nhất trước; hòa thì index nhỏ trước
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
    .map((x) => x.i);
  const result = [...floors];
  for (const i of order) {
    if (remainder <= 0) break;
    result[i] += 1;
    remainder -= 1;
  }
  return result;
}

/** Chia theo số tiền chỉ định; phần còn lại chia đều cho người không chỉ định. */
export function splitByAmounts(
  total: number,
  specified: { index: number; amount: number }[],
  participantCount: number
): number[] | null {
  if (!Number.isSafeInteger(total) || total < 0) return null;
  const result = new Array(participantCount).fill(0) as number[];
  let used = 0;
  for (const s of specified) {
    if (s.index < 0 || s.index >= participantCount) return null;
    if (!Number.isSafeInteger(s.amount) || s.amount < 0) return null;
    result[s.index] += s.amount;
    used += s.amount;
  }
  const rest = total - used;
  const free = participantCount - specified.length;
  if (rest < 0 || free < 0) return null;
  if (free === 0) return rest === 0 ? result : null;
  const shares = splitAmount(rest, free);
  let k = 0;
  for (let i = 0; i < participantCount; i++) {
    if (!specified.some((s) => s.index === i)) result[i] += shares[k++];
  }
  return result;
}

/** Tổng luôn === total (kiểm chứng). */
export function sharesSum(shares: number[]): number {
  return shares.reduce((a, b) => a + b, 0);
}
