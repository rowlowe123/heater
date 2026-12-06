import { and, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { hotTakes, hotTakeTeams, matchups, takeRatings, teams, votes } from "@/db/schema";
import {
  MATCHUP_TTL_MINUTES,
  MIN_HUMAN_VOTE_MS,
  RECENT_PAIR_WINDOW,
  VOTES_PER_MINUTE_PER_IP,
  VOTES_PER_MINUTE_PER_VOTER,
} from "./config";
import { rateHeadToHead } from "./glicko2";
import { pairKey, pickPair } from "./matchmaking";

export interface MatchupTake {
  id: number;
  text: string;
  teams: string[];
}

export interface Matchup {
  matchupId: string;
  takes: [MatchupTake, MatchupTake];
}

/** Choose two approved takes for this voter and record the matchup (its id is the vote token). */
export async function createMatchup(voterId: string): Promise<Matchup | null> {
  const candidates = await db
    .select({ id: hotTakes.id, rating: takeRatings.rating, deviation: takeRatings.deviation })
    .from(hotTakes)
    .innerJoin(takeRatings, eq(takeRatings.hotTakeId, hotTakes.id))
    .where(eq(hotTakes.status, "approved"));

  const recent = await db
    .select({ a: matchups.takeAId, b: matchups.takeBId })
    .from(matchups)
    .where(eq(matchups.voterId, voterId))
    .orderBy(desc(matchups.issuedAt))
    .limit(RECENT_PAIR_WINDOW);

  const pair = pickPair(candidates, new Set(recent.map((r) => pairKey(r.a, r.b))));
  if (!pair) return null;
  const [a, b] = pair;

  const [row] = await db
    .insert(matchups)
    .values({ voterId, takeAId: a.id, takeBId: b.id })
    .returning({ id: matchups.id });

  const details = await loadTakes([a.id, b.id]);
  return { matchupId: row.id, takes: [details.get(a.id)!, details.get(b.id)!] };
}

async function loadTakes(ids: number[]): Promise<Map<number, MatchupTake>> {
  const rows = await db
    .select({ id: hotTakes.id, text: hotTakes.text, team: teams.shortName })
    .from(hotTakes)
    .leftJoin(hotTakeTeams, eq(hotTakeTeams.hotTakeId, hotTakes.id))
    .leftJoin(teams, eq(teams.id, hotTakeTeams.teamId))
    .where(inArray(hotTakes.id, ids));

  const map = new Map<number, MatchupTake>();
  for (const r of rows) {
    const t = map.get(r.id) ?? { id: r.id, text: r.text, teams: [] };
    if (r.team) t.teams.push(r.team);
    map.set(r.id, t);
  }
  return map;
}

export type VoteOutcome =
  | { ok: true; counted: boolean }
  | { ok: false; status: 409 | 429; error: string };

/**
 * Record a vote and update both takes' ratings in one transaction.
 * The matchup is claimed atomically, so each token can be used exactly once.
 */
export async function castVote(input: {
  matchupId: string;
  winnerId: number;
  voterId: string;
  ipHash: string | null;
}): Promise<VoteOutcome> {
  if (await isRateLimited(input.voterId, input.ipHash)) {
    return { ok: false, status: 429, error: "Slow down — too many votes." };
  }

  return db.transaction(async (tx) => {
    const [m] = await tx
      .update(matchups)
      .set({ usedAt: sql`now()` })
      .where(
        and(
          eq(matchups.id, input.matchupId),
          eq(matchups.voterId, input.voterId),
          isNull(matchups.usedAt),
          gt(matchups.issuedAt, sql`now() - make_interval(mins => ${MATCHUP_TTL_MINUTES})`),
          or(eq(matchups.takeAId, input.winnerId), eq(matchups.takeBId, input.winnerId)),
        ),
      )
      .returning({
        id: matchups.id,
        takeAId: matchups.takeAId,
        takeBId: matchups.takeBId,
        // Measured on the DB clock so app/DB clock skew can't distort it.
        elapsedMs: sql<number>`(extract(epoch from clock_timestamp() - ${matchups.issuedAt}) * 1000)::float8`,
      });

    if (!m) {
      return {
        ok: false,
        status: 409,
        error: "This matchup is invalid, expired, or was already voted on.",
      } as const;
    }
    const loserId = input.winnerId === m.takeAId ? m.takeBId : m.takeAId;

    // Keep suspiciously fast votes for auditing, but don't let them move ratings.
    const tooFast = m.elapsedMs < MIN_HUMAN_VOTE_MS;

    await tx.insert(votes).values({
      matchupId: m.id,
      voterId: input.voterId,
      winnerId: input.winnerId,
      loserId,
      ipHash: input.ipHash,
      excluded: tooFast,
    });

    if (!tooFast) {
      // Lock both rating rows (in id order, to avoid deadlocks) before updating.
      const rows = await tx
        .select()
        .from(takeRatings)
        .where(inArray(takeRatings.hotTakeId, [input.winnerId, loserId]))
        .orderBy(takeRatings.hotTakeId)
        .for("update");
      const winner = rows.find((r) => r.hotTakeId === input.winnerId)!;
      const loser = rows.find((r) => r.hotTakeId === loserId)!;

      const next = rateHeadToHead(winner, loser);
      await tx
        .update(takeRatings)
        .set({ ...next.winner, wins: sql`${takeRatings.wins} + 1`, updatedAt: sql`now()` })
        .where(eq(takeRatings.hotTakeId, winner.hotTakeId));
      await tx
        .update(takeRatings)
        .set({ ...next.loser, losses: sql`${takeRatings.losses} + 1`, updatedAt: sql`now()` })
        .where(eq(takeRatings.hotTakeId, loser.hotTakeId));
    }

    return { ok: true, counted: !tooFast } as const;
  });
}

async function isRateLimited(voterId: string, ipHash: string | null): Promise<boolean> {
  const since = sql`now() - interval '1 minute'`;
  const [byVoter] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(votes)
    .where(and(eq(votes.voterId, voterId), gt(votes.createdAt, since)));
  if (byVoter.n >= VOTES_PER_MINUTE_PER_VOTER) return true;

  if (!ipHash) return false;
  const [byIp] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(votes)
    .where(and(eq(votes.ipHash, ipHash), gt(votes.createdAt, since)));
  return byIp.n >= VOTES_PER_MINUTE_PER_IP;
}
