import { describe, expect, it } from "vitest";
import { pairKey, pickPair, type Candidate } from "./matchmaking";

const take = (id: number, rating = 1500, deviation = 350): Candidate => ({ id, rating, deviation });

describe("pickPair", () => {
  it("returns null with fewer than two takes", () => {
    expect(pickPair([take(1)])).toBeNull();
  });

  it("never pairs a take with itself", () => {
    const takes = [take(1), take(2), take(3)];
    for (let i = 0; i < 500; i++) {
      const [a, b] = pickPair(takes)!;
      expect(a.id).not.toBe(b.id);
    }
  });

  it("avoids recently seen pairs when alternatives exist", () => {
    const takes = [take(1), take(2), take(3)];
    const seen = new Set([pairKey(1, 2), pairKey(1, 3)]);
    for (let i = 0; i < 300; i++) {
      const ids = pickPair(takes, seen)!.map((t) => t.id).sort();
      expect(ids).toEqual([2, 3]);
    }
  });

  it("favours close ratings and uncertain takes", () => {
    const takes = [take(1, 1500, 50), take(2, 1520, 50), take(3, 2200, 50), take(4, 1500, 350)];
    const counts = new Map<string, number>();
    for (let i = 0; i < 5000; i++) {
      const [a, b] = pickPair(takes)!;
      const k = pairKey(a.id, b.id);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    // The new take (4) should be in far more matchups than the outlier (3).
    const involving = (id: number) =>
      [...counts].filter(([k]) => k.split("-").includes(String(id))).reduce((s, [, n]) => s + n, 0);
    expect(involving(4)).toBeGreaterThan(involving(3) * 3);
    // A near-equal pair beats a 700-point mismatch.
    expect(counts.get(pairKey(1, 2)) ?? 0).toBeGreaterThan(counts.get(pairKey(1, 3)) ?? 0);
  });
});
