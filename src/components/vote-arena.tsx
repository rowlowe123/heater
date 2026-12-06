"use client";

import { useCallback, useEffect, useState } from "react";
import type { Matchup } from "@/lib/voting";

type State =
  | { kind: "loading" }
  | { kind: "ready"; matchup: Matchup }
  | { kind: "voted"; matchup: Matchup; winnerId: number }
  | { kind: "error"; message: string };

export function VoteArena() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [votesThisSession, setVotes] = useState(0);

  const loadNext = useCallback(async () => {
    setState({ kind: "loading" });
    const res = await fetch("/api/matchup", { method: "POST" });
    const data = await res.json();
    setState(res.ok ? { kind: "ready", matchup: data } : { kind: "error", message: data.error });
  }, []);

  const vote = useCallback(
    async (winnerId: number) => {
      if (state.kind !== "ready") return;
      const { matchup } = state;
      setState({ kind: "voted", matchup, winnerId });
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchupId: matchup.matchupId, winnerId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setState({ kind: "error", message: data.error ?? "Something went wrong." });
        return;
      }
      setVotes((n) => n + 1);
      setTimeout(loadNext, 450); // brief pause so the choice registers visually
    },
    [state, loadNext],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch on mount
    loadNext();
  }, [loadNext]);

  useEffect(() => {
    if (state.kind !== "ready") return;
    const [left, right] = state.matchup.takes;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") vote(left.id);
      if (e.key === "ArrowRight") vote(right.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, vote]);

  if (state.kind === "error") {
    return (
      <div className="text-center">
        <p className="text-red-400">{state.message}</p>
        <button onClick={loadNext} className="mt-4 rounded-lg bg-white/10 px-4 py-2 hover:bg-white/20">
          Try again
        </button>
      </div>
    );
  }

  const matchup = state.kind === "loading" ? null : state.matchup;
  const winnerId = state.kind === "voted" ? state.winnerId : null;

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="grid w-full gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
        <TakeCard take={matchup?.takes[0]} winnerId={winnerId} onPick={vote} disabled={state.kind !== "ready"} />
        <div className="flex items-center justify-center text-sm font-bold text-white/40">VS</div>
        <TakeCard take={matchup?.takes[1]} winnerId={winnerId} onPick={vote} disabled={state.kind !== "ready"} />
      </div>
      <div className="flex items-center gap-4 text-sm text-white/50">
        <button onClick={loadNext} disabled={state.kind !== "ready"} className="hover:text-white disabled:opacity-40">
          Skip this pair
        </button>
        <span>·</span>
        <span>{votesThisSession} votes this session</span>
        <span className="hidden sm:inline">· ← / → to vote</span>
      </div>
    </div>
  );
}

function TakeCard({
  take,
  winnerId,
  onPick,
  disabled,
}: {
  take?: Matchup["takes"][number];
  winnerId: number | null;
  onPick: (id: number) => void;
  disabled: boolean;
}) {
  if (!take) {
    return <div className="min-h-48 animate-pulse rounded-2xl border border-white/10 bg-white/5" />;
  }
  const picked = winnerId === take.id;
  const lost = winnerId !== null && !picked;
  return (
    <button
      onClick={() => onPick(take.id)}
      disabled={disabled}
      className={`flex min-h-48 flex-col justify-between gap-4 rounded-2xl border p-6 text-left transition
        ${picked ? "border-orange-500 bg-orange-500/20 scale-[1.02]" : "border-white/10 bg-white/5"}
        ${lost ? "opacity-40" : ""}
        ${!disabled ? "hover:border-orange-500/60 hover:bg-white/10 cursor-pointer" : ""}`}
    >
      <p className="text-xl font-semibold leading-snug">{take.text}</p>
      <div className="flex flex-wrap gap-2">
        {take.teams.map((t) => (
          <span key={t} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/70">
            {t}
          </span>
        ))}
      </div>
    </button>
  );
}
