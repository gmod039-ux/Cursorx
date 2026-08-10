/* Standalone verification of the case reward constraints and catalog pools. */
import { CASES, rollItem, rewardPreview, getCase } from "../src/game/cases";
import { CURSORS, PROFILE_FRAMES, GAME_RARITY_ORDER, typedItemPool, cursorPool, framePool } from "../src/game/catalog";
import type { GameRarity } from "../src/game/types";

let failures = 0;
function check(cond: boolean, msg: string) {
  if (!cond) {
    failures++;
    console.error(`  FAIL: ${msg}`);
  }
}

console.log("Catalog pools:");
for (const r of GAME_RARITY_ORDER) {
  const c = cursorPool(r).length;
  const f = framePool(r).length;
  console.log(`  ${r.padEnd(10)} cursors=${c} frames=${f}`);
  check(c > 0, `no cursors of rarity ${r}`);
  check(f > 0, `no frames of rarity ${r}`);
}
check(CURSORS.length > 0 && PROFILE_FRAMES.length > 0, "both families must exist");

console.log("\nCase definitions:");
check(CASES.length === 6, `expected 6 cases, got ${CASES.length}`);
const cursorCases = CASES.filter((c) => c.kind === "cursor");
const frameCases = CASES.filter((c) => c.kind === "frame");
check(cursorCases.length === 3, `expected 3 cursor cases, got ${cursorCases.length}`);
check(frameCases.length === 3, `expected 3 frame cases, got ${frameCases.length}`);

for (const def of CASES) {
  check(def.id === getCase(def.id)?.id, `getCase round-trip failed for ${def.id}`);
  const preview = rewardPreview(def);
  check(preview.length > 0, `${def.id} had empty reward preview`);
  check(preview.every((i) => i.type === def.kind), `${def.id} preview crossed reward families`);
  const all = typedItemPool(def.kind, "common").concat(
    ["rare", "epic", "legendary", "limited"].flatMap((r) => typedItemPool(def.kind, r as GameRarity)),
  );
  check(all.length > 0, `${def.id} family pool empty`);
}

console.log("\nRolling every case 20000 times (asserting reward family):");
for (const def of CASES) {
  const seen = new Set<string>();
  const types = new Set<string>();
  const crosses: number[] = [];
  for (let i = 0; i < 20000; i++) {
    const item = rollItem(def, 3);
    if (item.type !== def.kind) crosses.push(i);
    seen.add(item.id);
    types.add(item.type);
  }
  check(crosses.length === 0, `${def.id}: ${crosses.length} rolls crossed reward families`);
  check(types.size === 1 && [...types][0] === def.kind, `${def.id}: rolled wrong family types`);
  console.log(`  ${def.id.padEnd(24)} kind=${def.kind.padEnd(6)} distinct-items=${String(seen.size).padStart(3)} crosses=0`);
}

// Rarity tiers all reachable in aggregate across the family pools.
console.log("\nRarity coverage per case family (cursors/frames per rarity):");
for (const r of GAME_RARITY_ORDER) {
  const c = typedItemPool("cursor", r).length;
  const f = typedItemPool("frame", r).length;
  check(c > 0 && f > 0, `rarity ${r} missing in a family`);
  console.log(`  ${r.padEnd(10)} cursors=${c} frames=${f}`);
}

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);