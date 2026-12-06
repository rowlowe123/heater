import { describe, expect, it } from "vitest";
import { DEFAULT_RATING, rate, rateHeadToHead } from "./glicko2";

describe("glicko2", () => {
  it("matches the worked example in Glickman's paper", () => {
    const result = rate({ rating: 1500, deviation: 200, volatility: 0.06 }, [
      { opponent: { rating: 1400, deviation: 30, volatility: 0.06 }, score: 1 },
      { opponent: { rating: 1550, deviation: 100, volatility: 0.06 }, score: 0 },
      { opponent: { rating: 1700, deviation: 300, volatility: 0.06 }, score: 0 },
    ]);
    expect(result.rating).toBeCloseTo(1464.06, 1);
    expect(result.deviation).toBeCloseTo(151.52, 1);
    expect(result.volatility).toBeCloseTo(0.05999, 4);
  });

  it("moves the winner up and the loser down by the same amount for equal takes", () => {
    const { winner, loser } = rateHeadToHead(DEFAULT_RATING, DEFAULT_RATING);
    expect(winner.rating).toBeGreaterThan(1500);
    expect(loser.rating).toBeLessThan(1500);
    expect(winner.rating - 1500).toBeCloseTo(1500 - loser.rating, 6);
    expect(winner.deviation).toBeLessThan(350);
  });

  it("barely moves a strong favourite that wins as expected", () => {
    const strong = { rating: 1900, deviation: 60, volatility: 0.06 };
    const weak = { rating: 1300, deviation: 60, volatility: 0.06 };
    const { winner } = rateHeadToHead(strong, weak);
    expect(winner.rating - strong.rating).toBeLessThan(2);
  });
});
