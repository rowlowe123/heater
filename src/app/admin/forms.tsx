"use client";

import { useActionState, useRef } from "react";
import { createTake, login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="mx-auto flex max-w-sm flex-col gap-3">
      <h1 className="text-2xl font-bold">Admin login</h1>
      <input
        type="password"
        name="password"
        placeholder="Password"
        required
        className="rounded-lg border border-white/10 bg-white/5 px-3 py-2"
      />
      <button disabled={pending} className="rounded-lg bg-orange-600 px-4 py-2 font-medium hover:bg-orange-500 disabled:opacity-50">
        Log in
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}

export function NewTakeForm({ teams }: { teams: { id: number; name: string; shortName: string }[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const result = await createTake(prev, fd);
    if (!result) formRef.current?.reset();
    return result;
  }, null);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <textarea
        name="text"
        required
        maxLength={200}
        rows={2}
        placeholder="e.g. Everton will finish above Liverpool this season"
        className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
      />
      <fieldset>
        <legend className="mb-2 text-sm text-white/60">Teams (optional)</legend>
        <div className="flex flex-wrap gap-2">
          {teams.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm has-[:checked]:bg-orange-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-400">
              <input type="checkbox" name="teamIds" value={t.id} className="sr-only" />
              {t.shortName}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        <select name="status" defaultValue="approved" className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm">
          <option value="approved">Publish now</option>
          <option value="draft">Save as draft</option>
        </select>
        <button disabled={pending} className="rounded-lg bg-orange-600 px-4 py-2 font-medium hover:bg-orange-500 disabled:opacity-50">
          Add take
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </form>
  );
}
