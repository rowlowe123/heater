# Hot Takes FC

Voters pick the hotter of two Premier League hot takes. Every vote feeds a Glicko-2
rating, and the ratings make up an all-time power ranking.

- **Voting:** anonymous, tracked with a random id in a cookie
- **Ranking:** Glicko-2 ratings updated live; raw votes are the source of truth and can be replayed
- **Admin:** a single password-protected panel to add, approve and retire takes
- **Ready for user submissions:** `source`, `submitted_by` and `pending_review` status are in the schema, and the review queue is in the admin UI

## Stack

Next.js 16 (App Router, Cache Components) · PostgreSQL · Drizzle ORM · Tailwind CSS · Vitest

## Getting started

```bash
npm install
cp .env.example .env.local        # then fill in APP_SECRET and ADMIN_PASSWORD
npm run db:migrate                # create tables
npm run db:seed                   # 20 clubs + 40 starter takes (safe to re-run)
npm run dev                       # http://localhost:3000, admin at /admin
```

| Script | What it does |
|---|---|
| `npm test` | Unit tests (Glicko-2 vs. the paper's worked example, matchmaking) |
| `npm run db:generate` | Create a new migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Upsert clubs and add missing starter takes |
| `npm run ratings:rebuild` | Recompute all ratings by replaying every non-excluded vote |

## How it works

```
POST /api/matchup  ── picks 2 approved takes, stores a matchup row, returns its id (the vote token)
POST /api/vote     ── { matchupId, winnerId }: claims the matchup atomically, stores the vote,
                      updates both ratings in the same transaction
GET  /api/leaderboard
/            vote UI (click or ← / →)
/leaderboard all-time ranking; takes with < 10 votes are listed as "still being judged"
/admin       add / approve / retire takes, review queue
```

### Data model (`src/db/schema.ts`)

- `hot_takes`: text, `source` (admin|user), `status` (draft|pending_review|approved|rejected|retired)
- `teams`, `hot_take_teams`: club tagging (many-to-many)
- `matchups`: every pair handed out; the unguessable id is a single-use vote token
- `votes`: **source of truth**; never deleted, bad votes get `excluded = true`
- `take_ratings`: derived Glicko-2 state (rating, deviation, volatility, W/L)

### Ranking (`src/lib/glicko2.ts`)

Each vote is a head-to-head game. Glicko-2 tracks a rating plus a *deviation* (uncertainty),
so new takes move quickly, settle over time, and are marked provisional until they have 10 votes.
Because every vote is stored, you can change the algorithm (for example, to a batch Bradley–Terry fit)
and replay history with `npm run ratings:rebuild`.

### Matchmaking (`src/lib/matchmaking.ts`)

Take A is chosen weighted by uncertainty, which handles cold start. Take B is weighted towards
a similar rating, because close contests give the most information. Pairs the voter saw
recently are avoided, and left/right order is randomised.

### Abuse protection

- Votes need a valid, unused matchup issued to the same voter cookie, less than 60 minutes old
- The winner must be one of the two takes in the matchup
- Votes cast within 400 ms of the pair appearing are stored but excluded from ratings
- Rate limits: 40 votes/min per voter and 150 votes/min per IP (IPs are stored only as salted hashes)

All thresholds are in `src/lib/config.ts`.

## Deployment notes

- **Client IP:** per-IP limits read `X-Forwarded-For`. On Vercel, Cloudflare, or behind nginx or Caddy,
  the platform sets this header. If you run `next start` exposed directly to the internet,
  clients can spoof it, so put a reverse proxy in front that overwrites the header.
- Set a long random `APP_SECRET` and a strong `ADMIN_PASSWORD` in production.
- Any managed Postgres works (Neon, Supabase, RDS). Run `npm run db:migrate` on deploy.

### Deploying to Vercel + Neon

1. **Push to GitHub**, then in Vercel choose **Add New → Project** and import the repo.
   The defaults (Next.js, `npm run build`) are correct.
2. **Add the database:** in the Vercel project, open **Storage → Create Database → Neon** and connect
   it to the project. This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for you.
3. **Set environment variables** in **Settings → Environment Variables** (Production and Preview):
   - `APP_SECRET`: a new long random value (`openssl rand -hex 32`); don't reuse your local one
   - `ADMIN_PASSWORD`: a strong password
   - `DATABASE_POOL_MAX`: `3`
4. **Create the tables:** production deploys do this automatically. The `vercel-build` script
   (`scripts/vercel-build.mjs`) applies pending migrations before `next build`; preview deploys skip it.
   To migrate or seed by hand instead, put Neon's direct connection string in `DATABASE_URL_UNPOOLED`
   (Neon marks it sensitive, so `vercel env pull` only writes a placeholder) and run:
   ```bash
   npx vercel link
   npx vercel env pull .env.production.local --environment=production
   npm run db:migrate:prod           # uses DATABASE_URL_UNPOOLED
   npm run db:seed:prod              # optional: starter clubs and takes
   ```
   `.env.production.local` holds production secrets. It is git-ignored; delete it when you're done.
5. **Deploy:** redeploy from the Vercel dashboard (or push to `main`). Check `/`, `/leaderboard` and `/admin`.

After a schema change, run `npm run db:generate`, commit the migration, and run `npm run db:migrate:prod`
**before** pushing the code that depends on it.

## Next steps

1. **User submissions:** add accounts, then `POST /api/takes` → `status = 'pending_review'`, with
   per-user limits, a profanity filter and near-duplicate detection. The review queue already exists.
2. **Per-team leaderboards:** filter `getLeaderboard()` on `hot_take_teams`.
3. **Per-season boards:** add a `season` column and filter both matchups and the leaderboard.
4. **Nightly batch job:** run `ratings:rebuild` (or a Bradley–Terry fit) on a schedule.
