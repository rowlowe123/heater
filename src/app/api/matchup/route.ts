import { getOrCreateVoterId } from "@/lib/request";
import { createMatchup } from "@/lib/voting";

// POST, not GET: issuing a matchup writes a row (the one-time vote token).
export async function POST() {
  const voterId = await getOrCreateVoterId();
  const matchup = await createMatchup(voterId);
  if (!matchup) {
    return Response.json({ error: "Not enough hot takes yet." }, { status: 404 });
  }
  return Response.json(matchup, { headers: { "Cache-Control": "no-store" } });
}
