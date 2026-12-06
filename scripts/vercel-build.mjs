// Vercel runs this instead of `npm run build` (see "vercel-build" in package.json).
// Production builds apply pending migrations first, using the database URLs Vercel
// injects into the build. Preview builds skip it: they share the production database here.
import { execSync } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });

if (process.env.VERCEL_ENV === "production") {
  console.log("Applying database migrations...");
  run("node ./node_modules/drizzle-kit/bin.cjs migrate");
} else {
  console.log(`Skipping migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"}).`);
}

run("node ./node_modules/next/dist/bin/next build");
