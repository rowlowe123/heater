"use server";

import { eq, sql } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { db } from "@/db";
import { hotTakes, hotTakeTeams, takeRatings, takeStatus } from "@/db/schema";
import {
  checkAdminPassword,
  endAdminSession,
  isAdmin,
  startAdminSession,
} from "@/lib/admin-auth";

type Status = (typeof takeStatus.enumValues)[number];
const STATUSES = new Set<string>(takeStatus.enumValues);
const MAX_TAKE_LENGTH = 200;

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Not authorised");
}

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  if (!checkAdminPassword(String(formData.get("password") ?? ""))) return "Wrong password.";
  await startAdminSession();
  refresh();
  return null;
}

export async function logout() {
  await endAdminSession();
  refresh();
}

export async function createTake(_prev: string | null, formData: FormData): Promise<string | null> {
  await requireAdmin();
  const text = String(formData.get("text") ?? "").trim();
  const status = String(formData.get("status") ?? "approved");
  const teamIds = formData.getAll("teamIds").map(Number).filter(Number.isInteger);

  if (text.length < 5) return "Take is too short.";
  if (text.length > MAX_TAKE_LENGTH) return `Keep it under ${MAX_TAKE_LENGTH} characters.`;
  if (status !== "approved" && status !== "draft") return "New takes must be approved or draft.";

  await db.transaction(async (tx) => {
    const [take] = await tx
      .insert(hotTakes)
      .values({
        text,
        source: "admin",
        status: status as Status,
        approvedAt: status === "approved" ? new Date() : null,
      })
      .returning({ id: hotTakes.id });
    await tx.insert(takeRatings).values({ hotTakeId: take.id });
    if (teamIds.length > 0) {
      await tx.insert(hotTakeTeams).values(teamIds.map((teamId) => ({ hotTakeId: take.id, teamId })));
    }
  });

  revalidatePath("/leaderboard");
  refresh();
  return null;
}

export async function setTakeStatus(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  if (!Number.isInteger(id) || !STATUSES.has(status)) throw new Error("Bad request");

  await db
    .update(hotTakes)
    .set({
      status: status as Status,
      // Stamp the first approval; keep the original date on re-approval.
      approvedAt: status === "approved" ? sql`coalesce(${hotTakes.approvedAt}, now())` : undefined,
    })
    .where(eq(hotTakes.id, id));

  revalidatePath("/leaderboard");
  refresh();
}
