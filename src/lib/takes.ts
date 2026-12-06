import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { hotTakes, hotTakeTeams, takeRatings, teams } from "@/db/schema";

const teamList = sql<string[]>`coalesce(
  array_agg(${teams.shortName} order by ${teams.shortName}) filter (where ${teams.id} is not null),
  '{}'
)`;

export interface LeaderboardRow {
  id: number;
  text: string;
  status: "approved" | "retired";
  rating: number;
  deviation: number;
  wins: number;
  losses: number;
  teams: string[];
}

/** All-time board: every take that has ever been live (approved or since retired). */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const rows = await db
    .select({
      id: hotTakes.id,
      text: hotTakes.text,
      status: hotTakes.status,
      rating: takeRatings.rating,
      deviation: takeRatings.deviation,
      wins: takeRatings.wins,
      losses: takeRatings.losses,
      teams: teamList,
    })
    .from(hotTakes)
    .innerJoin(takeRatings, eq(takeRatings.hotTakeId, hotTakes.id))
    .leftJoin(hotTakeTeams, eq(hotTakeTeams.hotTakeId, hotTakes.id))
    .leftJoin(teams, eq(teams.id, hotTakeTeams.teamId))
    .where(inArray(hotTakes.status, ["approved", "retired"]))
    .groupBy(hotTakes.id, takeRatings.hotTakeId)
    .orderBy(desc(takeRatings.rating));
  return rows as LeaderboardRow[];
}

export async function getAllTakesForAdmin() {
  return db
    .select({
      id: hotTakes.id,
      text: hotTakes.text,
      status: hotTakes.status,
      source: hotTakes.source,
      createdAt: hotTakes.createdAt,
      rating: takeRatings.rating,
      wins: takeRatings.wins,
      losses: takeRatings.losses,
      teams: teamList,
    })
    .from(hotTakes)
    .leftJoin(takeRatings, eq(takeRatings.hotTakeId, hotTakes.id))
    .leftJoin(hotTakeTeams, eq(hotTakeTeams.hotTakeId, hotTakes.id))
    .leftJoin(teams, eq(teams.id, hotTakeTeams.teamId))
    .groupBy(hotTakes.id, takeRatings.hotTakeId)
    .orderBy(desc(hotTakes.createdAt));
}

export async function getTeams() {
  return db.select().from(teams).orderBy(teams.name);
}
