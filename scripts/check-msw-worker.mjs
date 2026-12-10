#!/usr/bin/env node
/**
 * Check that each app's committed `public/mockServiceWorker.js` was generated
 * by the same MSW major the app installs.
 *
 * MSW 2's postinstall copies its worker into every directory in the root
 * `msw.workerDirectory`, and MSW 3 has no postinstall. A v3 app listed there
 * gets a v2 worker on every install, and nothing else reports it.
 *
 * Usage: node scripts/check-msw-worker.mjs
 * Exits with 1 when a worker and its app's installed MSW differ in major.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const APPS = ["apps/demo", "apps/msw2-e2e"];

const major = (version) => version.split(".")[0];

let failed = false;
for (const app of APPS) {
  const installed = JSON.parse(
    readFileSync(join(root, app, "node_modules/msw/package.json"), "utf8")
  ).version;
  const worker = readFileSync(join(root, app, "public/mockServiceWorker.js"), "utf8");
  const generatedBy = /PACKAGE_VERSION = '(?<version>[^']+)'/u.exec(worker)?.groups?.version;

  if (generatedBy && major(generatedBy) === major(installed)) {
    console.log(`ok ${app}: worker ${generatedBy}, msw ${installed}`);
    continue;
  }
  failed = true;
  console.error(
    `check-msw-worker: ${app}/public/mockServiceWorker.js is from msw ${generatedBy ?? "unknown"}, but ${app} installs msw ${installed}.\n` +
      `Regenerate it with \`pnpm --filter ./${app} exec msw init\` and commit the result.`
  );
}

process.exit(failed ? 1 : 0);
