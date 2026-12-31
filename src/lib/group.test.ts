import { describe, it, expect } from "vitest";
import { computeShares, computeBalances, edgesFor } from "./group";

const P = ["a", "b", "c"];

describe("computeShares", () => {
  it("chia deu: 300k/3 = 100k moi nguoi", () => {
    const r = computeShares("equal", 300_000, P, {});
    expect("shares" in r && [...r.shares.values()]).toEqual([100_000, 100_000, 100_000]);
  });
  it("chia deu co du: 100k/3", () => {
    const r = computeShares("equal", 100_000, P, {});
    if (!("shares" in r)) throw new Error("loi");
    expect([...r.shares.values()].reduce((a, b) => a + b, 0)).toBe(100_000);
    expect(r.shares.get("a")).toBe(33_334);
  });
  it("theo so tien: tong phai = total", () => {
    const ok = computeShares("amount", 300_000, P, { a: 120_000, b: 90_000, c: 90_000 });
    expect("shares" in ok && ok.shares.get("a")).toBe(120_000);
    const bad = computeShares("amount", 300_000, P, { a: 50_000, b: 100_000, c: 100_000 });
    expect("error" in bad).toBe(true);
  });
  it("theo phan tram: 50/25/25", () => {
    const r = computeShares("percent", 101_000, P, { a: 50, b: 25, c: 25 });
    if (!("shares" in r)) throw new Error("loi");
    expect(r.shares.get("a")).toBe(50_500);
    expect([...r.shares.values()].reduce((x, y) => x + y, 0)).toBe(101_000);
    const bad = computeShares("percent", 100_000, P, { a: 50, b: 30, c: 10 });
    expect("error" in bad).toBe(true);
  });
  it("theo so suat: 2/1/1", () => {
    const r = computeShares("shares", 400_000, P, { a: 2, b: 1, c: 1 });
    if (!("shares" in r)) throw new Error("loi");
    expect(r.shares.get("a")).toBe(200_000);
    expect(r.shares.get("b")).toBe(100_000);
    const bad = computeShares("shares", 400_000, P, { a: 1.5, b: 1, c: 1 });
    expect("error" in bad).toBe(true);
  });
});

describe("computeBalances + edgesFor", () => {
  const members = P.map((id) => ({ id }));
  it("vi du nghiem thu: An tra 300k chia deu -> binh, chi no an 100k", () => {
    const expenses = [{
      payers: [{ member_id: "a", amount: 300_000 }],
      shares: [
        { member_id: "a", amount: 100_000 },
        { member_id: "b", amount: 100_000 },
        { member_id: "c", amount: 100_000 },
      ],
    }];
    const bal = computeBalances(members, expenses, []);
    expect(bal.get("a")).toBe(200_000);
    expect(bal.get("b")).toBe(-100_000);
    expect(bal.get("c")).toBe(-100_000);
    const { edges } = edgesFor(members, expenses, []);
    expect(edges).toEqual([
      { from: 1, to: 0, amount: 100_000, fromId: "b", toId: "a" },
      { from: 2, to: 0, amount: 100_000, fromId: "c", toId: "a" },
    ]);
  });

  it("payment confirmed giam no", () => {
    const expenses = [{
      payers: [{ member_id: "a", amount: 300_000 }],
      shares: [
        { member_id: "a", amount: 100_000 },
        { member_id: "b", amount: 100_000 },
        { member_id: "c", amount: 100_000 },
      ],
    }];
    const payments = [{ from_member_id: "b", to_member_id: "a", amount: 100_000, status: "confirmed" as const }];
    const bal = computeBalances(members, expenses, payments);
    expect(bal.get("a")).toBe(100_000);
    expect(bal.get("b")).toBe(0);
    expect(bal.get("c")).toBe(-100_000);
  });

  it("payment pending KHONG giam no", () => {
    const expenses = [{
      payers: [{ member_id: "a", amount: 300_000 }],
      shares: [
        { member_id: "a", amount: 100_000 },
        { member_id: "b", amount: 100_000 },
        { member_id: "c", amount: 100_000 },
      ],
    }];
    const payments = [{ from_member_id: "b", to_member_id: "a", amount: 100_000, status: "pending" as const }];
    const bal = computeBalances(members, expenses, payments);
    expect(bal.get("b")).toBe(-100_000);
  });

  it("nhieu payer: a tra 200k, b tra 100k; shares 100k moi nguoi", () => {
    const expenses = [{
      payers: [{ member_id: "a", amount: 200_000 }, { member_id: "b", amount: 100_000 }],
      shares: [
        { member_id: "a", amount: 100_000 },
        { member_id: "b", amount: 100_000 },
        { member_id: "c", amount: 100_000 },
      ],
    }];
    const bal = computeBalances(members, expenses, []);
    expect(bal.get("a")).toBe(100_000); // ung 200k chiu 100k
    expect(bal.get("b")).toBe(0);       // ung 100k chiu 100k
    expect(bal.get("c")).toBe(-100_000);
  });
});
