/**
 * Recomputes every take's rating from scratch by replaying all non-excluded votes in order.
 * Votes are the source of truth; ratings are derived. Run this after excluding spam votes
 * or changing the rating algorithm/constants. Takes a lock so live votes wait while it runs.
 *
 *   npm run ratings:rebuild
 */
import { asc, eq, sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { takeRatings, votes } from "../src/db/schema";
import { DEFAULT_RATING, rateHeadToHead, type Rating } from "../src/lib/glicko2";

async function main() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${takeRatings} in exclusive mode`);

    const ids = await tx.select({ id: takeRatings.hotTakeId }).from(takeRatings);
    const state = new Map<number, Rating & { wins: number; losses: number }>(
      ids.map(({ id }) => [id, { ...DEFAULT_RATING, wins: 0, losses: 0 }]),
    );

    const all = await tx
      .select({ winnerId: votes.winnerId, loserId: votes.loserId })
      .from(votes)
      .where(eq(votes.excluded, false))
      .orderBy(asc(votes.id));

    for (const v of all) {
      const w = state.get(v.winnerId);
      const l = state.get(v.loserId);
      if (!w || !l) continue;
      const next = rateHeadToHead(w, l);
      state.set(v.winnerId, { ...next.winner, wins: w.wins + 1, losses: w.losses });
      state.set(v.loserId, { ...next.loser, wins: l.wins, losses: l.losses + 1 });
    }

    for (const [id, r] of state) {
      await tx
        .update(takeRatings)
        .set({ ...r, updatedAt: sql`now()` })
        .where(eq(takeRatings.hotTakeId, id));
    }
    console.log(`Replayed ${all.length} votes across ${state.size} takes.`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
