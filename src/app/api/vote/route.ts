import { getIpHash, getVoterId } from "@/lib/request";
import { castVote } from "@/lib/voting";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const voterId = await getVoterId();
  if (!voterId) return Response.json({ error: "No voter session." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const matchupId = body?.matchupId;
  const winnerId = body?.winnerId;
  if (typeof matchupId !== "string" || !UUID_RE.test(matchupId) || !Number.isInteger(winnerId)) {
    return Response.json({ error: "Expected { matchupId, winnerId }." }, { status: 400 });
  }

  const result = await castVote({ matchupId, winnerId, voterId, ipHash: await getIpHash() });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ counted: result.counted });
}
