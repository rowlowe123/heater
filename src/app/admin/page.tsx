import { Suspense } from "react";
import { isAdmin } from "@/lib/admin-auth";
import { getAllTakesForAdmin, getTeams } from "@/lib/takes";
import { logout, setTakeStatus } from "./actions";
import { LoginForm, NewTakeForm } from "./forms";

export const metadata = { title: "Admin · Hot Takes FC", robots: { index: false } };

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-white/50">Loading…</p>}>
      <AdminGate />
    </Suspense>
  );
}

async function AdminGate() {
  if (!(await isAdmin())) return <LoginForm />;

  const [takes, teams] = await Promise.all([getAllTakesForAdmin(), getTeams()]);
  const pending = takes.filter((t) => t.status === "pending_review");

  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Admin</h1>
        <form action={logout}>
          <button className="text-sm text-white/60 hover:text-white">Log out</button>
        </form>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Add a hot take</h2>
        <NewTakeForm teams={teams} />
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold">Review queue</h2>
        <p className="mb-3 text-sm text-white/50">
          User-submitted takes will appear here once submissions are switched on.
        </p>
        {pending.length === 0 ? (
          <p className="text-white/40">Nothing waiting for review.</p>
        ) : (
          <TakeList takes={pending} />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">All takes ({takes.length})</h2>
        <TakeList takes={takes.filter((t) => t.status !== "pending_review")} />
      </section>
    </div>
  );
}

const ACTIONS: Record<string, { label: string; to: string }[]> = {
  draft: [{ label: "Approve", to: "approved" }],
  pending_review: [
    { label: "Approve", to: "approved" },
    { label: "Reject", to: "rejected" },
  ],
  approved: [{ label: "Retire", to: "retired" }],
  retired: [{ label: "Reinstate", to: "approved" }],
  rejected: [{ label: "Approve", to: "approved" }],
};

function TakeList({ takes }: { takes: Awaited<ReturnType<typeof getAllTakesForAdmin>> }) {
  return (
    <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
      {takes.map((t) => (
        <li key={t.id} className="flex items-center gap-4 p-4">
          <div className="min-w-0 flex-1">
            <p>{t.text}</p>
            <p className="mt-1 text-xs text-white/50">
              <span className="uppercase">{t.status.replace("_", " ")}</span>
              {t.teams.length > 0 && ` · ${t.teams.join(", ")}`}
              {t.rating != null && ` · ${Math.round(t.rating)} (${t.wins}W–${t.losses}L)`}
              {t.source === "user" && " · user submitted"}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {ACTIONS[t.status]?.map((a) => (
              <form key={a.to} action={setTakeStatus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value={a.to} />
                <button className="rounded-md bg-white/10 px-3 py-1 text-sm hover:bg-white/20">{a.label}</button>
              </form>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
