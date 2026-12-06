CREATE TYPE "public"."take_source" AS ENUM('admin', 'user');--> statement-breakpoint
CREATE TYPE "public"."take_status" AS ENUM('draft', 'pending_review', 'approved', 'rejected', 'retired');--> statement-breakpoint
CREATE TABLE "hot_take_teams" (
	"hot_take_id" integer NOT NULL,
	"team_id" integer NOT NULL,
	CONSTRAINT "hot_take_teams_hot_take_id_team_id_pk" PRIMARY KEY("hot_take_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "hot_takes" (
	"id" serial PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"source" "take_source" DEFAULT 'admin' NOT NULL,
	"submitted_by" text,
	"status" "take_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "matchups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"voter_id" uuid NOT NULL,
	"take_a_id" integer NOT NULL,
	"take_b_id" integer NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "take_ratings" (
	"hot_take_id" integer PRIMARY KEY NOT NULL,
	"rating" double precision DEFAULT 1500 NOT NULL,
	"deviation" double precision DEFAULT 350 NOT NULL,
	"volatility" double precision DEFAULT 0.06 NOT NULL,
	"wins" integer DEFAULT 0 NOT NULL,
	"losses" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"short_name" text NOT NULL,
	CONSTRAINT "teams_short_name_unique" UNIQUE("short_name")
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"matchup_id" uuid NOT NULL,
	"voter_id" uuid NOT NULL,
	"winner_id" integer NOT NULL,
	"loser_id" integer NOT NULL,
	"ip_hash" text,
	"excluded" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hot_take_teams" ADD CONSTRAINT "hot_take_teams_hot_take_id_hot_takes_id_fk" FOREIGN KEY ("hot_take_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hot_take_teams" ADD CONSTRAINT "hot_take_teams_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchups" ADD CONSTRAINT "matchups_take_a_id_hot_takes_id_fk" FOREIGN KEY ("take_a_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matchups" ADD CONSTRAINT "matchups_take_b_id_hot_takes_id_fk" FOREIGN KEY ("take_b_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "take_ratings" ADD CONSTRAINT "take_ratings_hot_take_id_hot_takes_id_fk" FOREIGN KEY ("hot_take_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_matchup_id_matchups_id_fk" FOREIGN KEY ("matchup_id") REFERENCES "public"."matchups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_winner_id_hot_takes_id_fk" FOREIGN KEY ("winner_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_loser_id_hot_takes_id_fk" FOREIGN KEY ("loser_id") REFERENCES "public"."hot_takes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hot_takes_status_idx" ON "hot_takes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "matchups_voter_idx" ON "matchups" USING btree ("voter_id","issued_at");--> statement-breakpoint
CREATE UNIQUE INDEX "votes_matchup_uq" ON "votes" USING btree ("matchup_id");--> statement-breakpoint
CREATE INDEX "votes_voter_idx" ON "votes" USING btree ("voter_id","created_at");