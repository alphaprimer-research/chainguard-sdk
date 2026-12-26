/**
 * Example: historical incidents report.
 *
 * Queries recent high-value confirmed exploits and prints a summary.
 * Run: `CG_API_KEY=cg_live_... node --experimental-strip-types incidents-report.ts`
 */
import { ChainGuard } from "../src/index.js";

const apiKey = process.env.CG_API_KEY;
if (!apiKey) {
  console.error("Set CG_API_KEY to a Full-tier cg_live_... key.");
  process.exit(1);
}

const cg = new ChainGuard({ apiKey });

async function main(): Promise<void> {
  // Aggregate statistics.
  const stats = await cg.stats();
  console.log("Monitored chains:", stats.monitored_chains.join(", "));
  for (const [win, w] of Object.entries(stats.windows ?? {})) {
    console.log(`  ${win.padEnd(9)} ${String(w.count).padStart(6)} incidents  $${w.total_usd.toLocaleString("en-US")}`);
  }

  // Recent high-value incidents.
  const list = await cg.incidents.list({ limit: 10, minUsd: 100_000, detail: "full" });
  console.log("\nRecent high-value incidents:");
  for (const e of list.items) {
    const usd = e.data?.estimatedUsd ?? 0;
    console.log(
      `  ${e.detected_at.slice(0, 10)}  ${e.chain.padEnd(10)} $${usd.toLocaleString("en-US").padStart(12)}  ${e.victim_label || "unknown"}`,
    );
  }

  // Address reputation.
  const firstIncident = list.items[0];
  if (firstIncident?.attacker_address) {
    const profile = await cg.address(firstIncident.attacker_address).profile();
    console.log(`\nAttacker profile (${firstIncident.attacker_address}):`, profile.profile);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
