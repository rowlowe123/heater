import { Suspense } from "react";
import { connection } from "next/server";
import { PROVISIONAL_MIN_COMPARISONS } from "@/lib/config";
import { getLeaderboard, type LeaderboardRow } from "@/lib/takes";

export const metadata = { title: "Leaderboard · Hot Takes FC" };

export default function LeaderboardPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold">All-time power ranking</h1>
        <p className="mt-2 text-white/60">
          Ranked by Glicko-2 rating from every head-to-head vote. Hotter takes sit higher.
        </p>
      </div>
      <Suspense fallback={<p className="text-white/50">Loading rankings…</p>}>
        <Rankings />
      </Suspense>
    </div>
  );
}

async function Rankings() {
  await connection();
  const rows = await getLeaderboard();
  const isProvisional = (r: LeaderboardRow) => r.wins + r.losses < PROVISIONAL_MIN_COMPARISONS;
  const ranked = rows.filter((r) => !isProvisional(r));
  // Retired takes that never settled are dropped rather than shown as "still being judged".
  const provisional = rows.filter((r) => isProvisional(r) && r.status === "approved");

  if (rows.length === 0) return <p className="text-white/50">No takes yet.</p>;

  return (
    <>
      {ranked.length > 0 ? (
        <RankTable rows={ranked} numbered />
      ) : (
        <p className="text-white/50">
          Nothing is ranked yet — a take needs {PROVISIONAL_MIN_COMPARISONS} votes to place. Go vote!
        </p>
      )}
      {provisional.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-semibold">Still being judged</h2>
          <p className="mb-3 text-sm text-white/50">
            Fewer than {PROVISIONAL_MIN_COMPARISONS} votes so far, so the rating is still settling.
          </p>
          <RankTable rows={provisional} />
        </section>
      )}
    </>
  );
}

function RankTable({ rows, numbered = false }: { rows: LeaderboardRow[]; numbered?: boolean }) {
  return (
    <ol className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
      {rows.map((r, i) => {
        const total = r.wins + r.losses;
        return (
          <li key={r.id} className="flex items-start gap-4 p-4">
            <span className="w-8 shrink-0 text-right text-lg font-bold text-orange-500">
              {numbered ? i + 1 : "–"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{r.text}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-white/50">
                {r.teams.map((t) => (
                  <span key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-white/70">{t}</span>
                ))}
                {r.status === "retired" && (
                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-sky-300">retired</span>
                )}
                <span>
                  {r.wins}W–{r.losses}L
                  {total > 0 && ` · picked ${Math.round((100 * r.wins) / total)}%`}
                </span>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-lg font-semibold tabular-nums">{Math.round(r.rating)}</div>
              <div className="text-xs text-white/40 tabular-nums">±{Math.round(r.deviation * 2)}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
