import {
  bigserial,
  boolean,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Lifecycle of a take. Only `approved` takes are served in matchups.
 * - draft:           admin is still writing it
 * - pending_review:  future user submissions land here
 * - approved:        live in matchups and on the leaderboard
 * - rejected:        never shown
 * - retired:         aged out / came true; off matchups, still on the all-time board
 */
export const takeStatus = pgEnum("take_status", [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "retired",
]);

export const takeSource = pgEnum("take_source", ["admin", "user"]);

export const teams = pgTable("teams", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull().unique(),
});

export const hotTakes = pgTable(
  "hot_takes",
  {
    id: serial("id").primaryKey(),
    text: text("text").notNull(),
    source: takeSource("source").notNull().default("admin"),
    // Reserved for user submissions: will reference a users table once accounts exist.
    submittedBy: text("submitted_by"),
    status: takeStatus("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (t) => [index("hot_takes_status_idx").on(t.status)],
);

export const hotTakeTeams = pgTable(
  "hot_take_teams",
  {
    hotTakeId: integer("hot_take_id")
      .notNull()
      .references(() => hotTakes.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.hotTakeId, t.teamId] })],
);

/** Derived state: can always be rebuilt from `votes` (see scripts/rebuild-ratings.ts). */
export const takeRatings = pgTable("take_ratings", {
  hotTakeId: integer("hot_take_id")
    .primaryKey()
    .references(() => hotTakes.id, { onDelete: "cascade" }),
  rating: doublePrecision("rating").notNull().default(1500),
  deviation: doublePrecision("deviation").notNull().default(350),
  volatility: doublePrecision("volatility").notNull().default(0.06),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every pair the server hands out. The (unguessable) id doubles as the one-time
 * vote token: a vote is only accepted for an unused matchup issued to the same voter.
 */
export const matchups = pgTable(
  "matchups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    voterId: uuid("voter_id").notNull(),
    takeAId: integer("take_a_id")
      .notNull()
      .references(() => hotTakes.id, { onDelete: "cascade" }),
    takeBId: integer("take_b_id")
      .notNull()
      .references(() => hotTakes.id, { onDelete: "cascade" }),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (t) => [index("matchups_voter_idx").on(t.voterId, t.issuedAt)],
);

/** Source of truth for the rankings. Never deleted; bad votes get `excluded = true`. */
export const votes = pgTable(
  "votes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    matchupId: uuid("matchup_id")
      .notNull()
      .references(() => matchups.id, { onDelete: "cascade" }),
    voterId: uuid("voter_id").notNull(),
    winnerId: integer("winner_id")
      .notNull()
      .references(() => hotTakes.id, { onDelete: "cascade" }),
    loserId: integer("loser_id")
      .notNull()
      .references(() => hotTakes.id, { onDelete: "cascade" }),
    ipHash: text("ip_hash"),
    // Set when a vote looks automated (e.g. answered faster than a human can read).
    excluded: boolean("excluded").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("votes_matchup_uq").on(t.matchupId),
    index("votes_voter_idx").on(t.voterId, t.createdAt),
  ],
);
