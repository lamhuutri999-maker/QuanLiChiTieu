import type { Category } from "./types";

/**
 * Gợi ý danh mục theo từ khóa trong ghi chú — chạy hoàn toàn offline,
 * người dùng luôn xác nhận trước khi lưu. Không gọi API ngoài.
 */

const KEYWORDS: { cat: string; words: string[] }[] = [
  { cat: "an uong", words: ["an ", "com", "pho", "bun", "mi ", "bun bo", "bun rieu", "bun cha", "lau", "quan", "nha hang", "nha hang", "tra sua", "cafe", "ca phe", "tra da", "sinh to", "bánh", "banh", "pizza", "burger", "kfc", "lotteria", "highlands", "gong cha", "grab food", "shoee", "delivery", "ship", "an trua", "an toi", "an sang", "com trua", "com toi", "snack", "do an", "do uong", "bia", "nuoc ngot", "tra", "ca phe", "milk tea", "trung", "com ga", "com suon", "bun dau", "goi cuon", "banh mi", "fastfood", "fast food", "nhau", "cuoi", "sinh nhat", "tiec"] },
  { cat: "di lai", words: ["xang", "grab", "taxi", "be", "bus", "xe buyt", "xe om", "metro", "tau dien", "ve tau", "ve may bay", "khach san", "khach", "di choi", "du lich", "parking", "do xe", "gui xe", "vien phi", "cao toc", "thue xe", "vinfast", "grabbike", "be bike", "ship"] },
  { cat: "nha o", words: ["tien nha", "thue nha", "dien", "nuoc", "internet", "wifi", "ve sinh", "rac", "bao tri", "sua nha", "noi that", "noi that", "son", "ve sinh", "phi quan ly", "management"] },
  { cat: "dien nuoc", words: ["tien dien", "tien nuoc", "evn", "dien luc", "nuoc sach", "nuoc may"] },
  { cat: "hoc tap", words: ["hoc phi", "sach", "vở", "vo", "but", "but chi", "trung tam", "gia su", "khoa hoc", "khoa", "thi", "luan van", "trinh do", "udemy", "coursera", "tieng anh", "du hoc", "bang cap", "chung chi"] },
  { cat: "suc khoe", words: ["thuoc", "vien uong", "benh vien", "kham", "bac si", "nha thuoc", "vien", "kham benh", "xet nghiem", "sieu am", "chup ct", "rang", "nha khoa", "mat", "kinh"] },
  { cat: "giai tri", words: ["phim", "netflix", "spotify", "youtube", "game", "zing", "spotify", "hoa", "den", "am nhac", "concert", "bua tiec", "du lich", "da bong", "gym", "bơi", "boi", "yoga", "the thao", "bida", "karaoke", "gam"] },
  { cat: "mua sam", words: ["shopee", "tiki", "lazada", "sendo", "fpt shop", "the gioi di dong", "dien thoai", "quan ao", "giay", "tui", "do dung", "nha", "sieuthi", "siêu thi", "cho", "market", "winmart", "coopmart", "circle k", "lotteria", "fahasa", "cellphones"] },
  { cat: "luong", words: ["luong", "thuong", "bonus", "tien thuong", "cong", "hoan", "doanh thu", "ban hang", "sale", "freelance", "lai", "lai suat"] },
];

function fold(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
}

/** Tra ve category phu hop nhat voi ghi chu, hoac null. */
export function suggestCategory(note: string, categories: Category[], kind: "expense" | "income"): Category | null {
  const text = ` ${fold(note)} `;
  if (text.trim().length < 2) return null;
  const pool = categories.filter((c) => c.kind === kind);
  let best: Category | null = null;
  let bestScore = 0;
  for (const cat of pool) {
    const catName = fold(cat.name);
    let score = 0;
    // ten danh muc xuat hien nguyen trong ghi chu -> diem cao
    if (catName.length >= 2 && text.includes(catName)) score += 3;
    // tu khoa gan voi nhom danh muc
    for (const kw of KEYWORDS) {
      if (catName.includes(kw.cat) || kw.cat.includes(catName)) {
        for (const w of kw.words) {
          if (text.includes(w)) score += 1;
        }
      }
    }
    if (score > bestScore) { bestScore = score; best = cat; }
  }
  return bestScore >= 2 ? best : null;
}
