/**
 * Picks which two takes to show a voter.
 *
 * Random pairing wastes votes (a mild take vs. an unhinged one tells us nothing),
 * so we:
 *   1. pick take A with probability proportional to its rating deviation, so new
 *      or under-tested takes get shown more (this solves cold start);
 *   2. pick take B favouring a similar rating — close contests carry the most
 *      information — again nudged towards uncertain takes;
 *   3. avoid pairs this voter has recently seen;
 *   4. shuffle left/right so position bias doesn't leak into the ratings.
 */

export interface Candidate {
  id: number;
  rating: number;
  deviation: number;
}

/** Rating gap at which a pairing becomes ~e⁻¹ as attractive as an even one. */
const CLOSENESS_SCALE = 250;

export const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function pickPair(
  candidates: Candidate[],
  recentPairs: Set<string> = new Set(),
  random: () => number = Math.random,
): [Candidate, Candidate] | null {
  if (candidates.length < 2) return null;

  const freshPartners = (x: Candidate) =>
    candidates.filter((c) => c.id !== x.id && !recentPairs.has(pairKey(x.id, c.id)));

  // Only start from a take that still has an unseen partner (unless none do).
  const starters = candidates.filter((c) => freshPartners(c).length > 0);
  const a = weightedPick(starters.length > 0 ? starters : candidates, (c) => c.deviation, random);

  const fresh = freshPartners(a);
  const pool = fresh.length > 0 ? fresh : candidates.filter((c) => c.id !== a.id);

  const b = weightedPick(
    pool,
    (c) => {
      const gap = (c.rating - a.rating) / CLOSENESS_SCALE;
      return Math.exp(-gap * gap) * (0.5 + c.deviation / 350);
    },
    random,
  );

  return random() < 0.5 ? [a, b] : [b, a];
}

function weightedPick<T>(items: T[], weight: (item: T) => number, random: () => number): T {
  const weights = items.map((i) => Math.max(weight(i), 1e-9));
  const total = weights.reduce((s, w) => s + w, 0);
  let r = random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
