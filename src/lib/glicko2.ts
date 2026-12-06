/**
 * Glicko-2 rating system (Mark Glickman, http://www.glicko.net/glicko/glicko2.pdf).
 *
 * Each take has a rating (≈ "how hot"), a deviation (how unsure we are), and a
 * volatility (how erratic its results are). New takes start at 1500 ± 350; the
 * deviation shrinks as they collect votes, which is what lets us mark takes as
 * "provisional" and feed under-tested ones into more matchups.
 */

export interface Rating {
  rating: number;
  deviation: number;
  volatility: number;
}

export interface GameResult {
  opponent: Rating;
  /** 1 = this take won (judged hotter), 0 = lost. */
  score: 0 | 1 | 0.5;
}

export const DEFAULT_RATING: Rating = { rating: 1500, deviation: 350, volatility: 0.06 };

/** System constant: how much volatility can change. Glickman suggests 0.3–1.2. */
const TAU = 0.5;
const SCALE = 173.7178;
const CONVERGENCE = 1e-6;
const MIN_DEVIATION = 30;
const MAX_DEVIATION = 350;

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const expected = (mu: number, muJ: number, phiJ: number) =>
  1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));

/** Rate one player against a set of results within a single rating period. */
export function rate(player: Rating, results: GameResult[]): Rating {
  const mu = (player.rating - 1500) / SCALE;
  const phi = player.deviation / SCALE;
  const sigma = player.volatility;

  if (results.length === 0) {
    // No games: only the deviation grows.
    const phiStar = Math.sqrt(phi * phi + sigma * sigma);
    return { ...player, deviation: clampDeviation(phiStar * SCALE) };
  }

  let vInv = 0;
  let deltaSum = 0;
  for (const { opponent, score } of results) {
    const muJ = (opponent.rating - 1500) / SCALE;
    const phiJ = opponent.deviation / SCALE;
    const gJ = g(phiJ);
    const e = expected(mu, muJ, phiJ);
    vInv += gJ * gJ * e * (1 - e);
    deltaSum += gJ * (score - e);
  }
  const v = 1 / vInv;
  const delta = v * deltaSum;

  const newSigma = newVolatility(phi, sigma, v, delta);
  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * deltaSum;

  return {
    rating: newMu * SCALE + 1500,
    deviation: clampDeviation(newPhi * SCALE),
    volatility: newSigma,
  };
}

/** Convenience: update both takes after a single head-to-head vote. */
export function rateHeadToHead(winner: Rating, loser: Rating): { winner: Rating; loser: Rating } {
  return {
    winner: rate(winner, [{ opponent: loser, score: 1 }]),
    loser: rate(loser, [{ opponent: winner, score: 0 }]),
  };
}

// Step 5 of the paper: Illinois-algorithm root find for the new volatility.
function newVolatility(phi: number, sigma: number, v: number, delta: number): number {
  const a = Math.log(sigma * sigma);
  const f = (x: number) => {
    const ex = Math.exp(x);
    const d = phi * phi + v + ex;
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * d * d) - (x - a) / (TAU * TAU);
  };

  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }

  let fA = f(A);
  let fB = f(B);
  while (Math.abs(B - A) > CONVERGENCE) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }
  return Math.exp(A / 2);
}

function clampDeviation(d: number) {
  return Math.min(MAX_DEVIATION, Math.max(MIN_DEVIATION, d));
}
