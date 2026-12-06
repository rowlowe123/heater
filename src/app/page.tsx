import { VoteArena } from "@/components/vote-arena";
import { VOTE_PROMPT, VOTE_PROMPT_HINT } from "@/lib/config";

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">{VOTE_PROMPT}</h1>
        <p className="mt-2 text-white/60">{VOTE_PROMPT_HINT}</p>
      </div>
      <VoteArena />
    </div>
  );
}
