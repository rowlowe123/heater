import { connection } from "next/server";
import { getLeaderboard } from "@/lib/takes";

export async function GET() {
  await connection();
  return Response.json(await getLeaderboard());
}
