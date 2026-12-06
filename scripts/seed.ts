/**
 * Seeds clubs and a starter set of admin hot takes.
 * Safe to re-run: clubs are upserted and takes whose text already exists are skipped.
 *
 *   npm run db:seed
 */
import { inArray, sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { hotTakes, hotTakeTeams, takeRatings, teams } from "../src/db/schema";

const CLUBS: [string, string][] = [
  ["Arsenal", "ARS"],
  ["Aston Villa", "AVL"],
  ["Bournemouth", "BOU"],
  ["Brentford", "BRE"],
  ["Brighton & Hove Albion", "BHA"],
  ["Burnley", "BUR"],
  ["Chelsea", "CHE"],
  ["Crystal Palace", "CRY"],
  ["Everton", "EVE"],
  ["Fulham", "FUL"],
  ["Leeds United", "LEE"],
  ["Liverpool", "LIV"],
  ["Manchester City", "MCI"],
  ["Manchester United", "MUN"],
  ["Newcastle United", "NEW"],
  ["Nottingham Forest", "NFO"],
  ["Sunderland", "SUN"],
  ["Tottenham Hotspur", "TOT"],
  ["West Ham United", "WHU"],
  ["Wolverhampton Wanderers", "WOL"],
];

// [take, team short names]
const TAKES: [string, string[]][] = [
  ["Tottenham will win the Premier League before Arsenal win another one", ["TOT", "ARS"]],
  ["Manchester United will finish in the bottom half this season", ["MUN"]],
  ["Everton will finish above Liverpool this season", ["EVE", "LIV"]],
  ["Manchester City's dynasty is over — they won't win the league again this decade", ["MCI"]],
  ["Newcastle will win the Premier League within the next five years", ["NEW"]],
  ["Chelsea's huge squad will win nothing this season", ["CHE"]],
  ["Brighton are a better-run club than Manchester United", ["BHA", "MUN"]],
  ["Aston Villa will win the Champions League before Arsenal do", ["AVL", "ARS"]],
  ["Arsenal will finish outside the top four this season", ["ARS"]],
  ["Liverpool will go a full season without losing at Anfield", ["LIV"]],
  ["West Ham will be relegated this season", ["WHU"]],
  ["Nottingham Forest will qualify for the Champions League again", ["NFO"]],
  ["Brentford will finish in the top eight", ["BRE"]],
  ["Crystal Palace will win another major trophy within three years", ["CRY"]],
  ["Fulham will finish above Chelsea", ["FUL", "CHE"]],
  ["Sunderland will finish in the top half", ["SUN"]],
  ["Leeds will finish above Manchester United", ["LEE", "MUN"]],
  ["Wolves will be relegated this season", ["WOL"]],
  ["Bournemouth will qualify for Europe", ["BOU"]],
  ["Burnley will stay up comfortably", ["BUR"]],
  ["All three promoted teams will survive this season", []],
  ["No English club will reach a Champions League semi-final this season", []],
  ["The Premier League title will be decided on goal difference", []],
  ["A newly promoted club will finish in the top six", []],
  ["VAR will be scrapped from the Premier League within two years", []],
  ["The Premier League is no longer the best league in the world", []],
  ["Manchester United will sack their manager before Christmas", ["MUN"]],
  ["Tottenham will win a trophy this season", ["TOT"]],
  ["Chelsea will finish below Brighton", ["CHE", "BHA"]],
  ["Liverpool will finish outside the top four", ["LIV"]],
  ["Manchester City will finish below Aston Villa", ["MCI", "AVL"]],
  ["Newcastle will win the FA Cup this season", ["NEW"]],
  ["Arsenal will win the Champions League this season", ["ARS"]],
  ["West Ham will finish above Tottenham", ["WHU", "TOT"]],
  ["Everton will qualify for Europe in their new stadium's first seasons", ["EVE"]],
  ["The 'Big Six' label is dead — it's a Big Three at most", []],
  ["England will win the next major tournament", []],
  ["Every Premier League club will have a sacked manager within two seasons", []],
  ["A goalkeeper will win the Premier League Player of the Season", []],
  ["Manchester United will go 10 league games without a win this season", ["MUN"]],
];

async function main() {
  await db
    .insert(teams)
    .values(CLUBS.map(([name, shortName]) => ({ name, shortName })))
    .onConflictDoUpdate({ target: teams.shortName, set: { name: sql`excluded.name` } });

  const teamRows = await db.select().from(teams);
  const teamId = new Map(teamRows.map((t) => [t.shortName, t.id]));

  const existing = await db
    .select({ text: hotTakes.text })
    .from(hotTakes)
    .where(inArray(hotTakes.text, TAKES.map(([t]) => t)));
  const have = new Set(existing.map((e) => e.text));

  let added = 0;
  for (const [text, clubCodes] of TAKES) {
    if (have.has(text)) continue;
    await db.transaction(async (tx) => {
      const [take] = await tx
        .insert(hotTakes)
        .values({ text, source: "admin", status: "approved", approvedAt: new Date() })
        .returning({ id: hotTakes.id });
      await tx.insert(takeRatings).values({ hotTakeId: take.id });
      const links = clubCodes.map((c) => {
        const id = teamId.get(c);
        if (!id) throw new Error(`Unknown club code ${c}`);
        return { hotTakeId: take.id, teamId: id };
      });
      if (links.length) await tx.insert(hotTakeTeams).values(links);
    });
    added++;
  }

  console.log(`Clubs: ${CLUBS.length} upserted. Takes: ${added} added, ${have.size} already present.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
