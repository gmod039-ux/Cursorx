import { create } from "zustand";
import type {
  DailyReward,
  GameCursor,
  GameSnapshot,
  GameRarity,
  OwnedCursor,
  PayMethod,
  UpgradeId,
} from "@/game/types";
import { CURSORS, CURSOR_TOTAL, cursorPool, LIMITED_CURSORS } from "@/game/catalog";
import { getCase, rollRarity } from "@/game/cases";
import {
  autoCoinsPerSecond,
  coinsPerClick,
  comboMultiplier,
  UPGRADES,
  upgradeCost,
} from "@/game/shop";
import { ACHIEVEMENTS } from "@/game/achievements";
import { sfx, unlockAudio } from "@/game/sounds";
import { accountScopeKey } from "@/store/profile";
import { useProgressionStore } from "@/store/progression";

const DAY_MS = 86_400_000;
const COMBO_WINDOW = 3000;

/**
 * The save slot is scoped to the active account so each signed-in Google
 * account (and the guest) keeps its own Arcade progress. Switching accounts
 * re-hydrates from the new slot.
 */
function storageKey(): string {
  return `cursorx:game:v1:${accountScopeKey()}`;
}

/** 30-day daily reward calendar. Cycles after day 30. */
const DAILY_REWARDS: DailyReward[] = [
  { day: 1, kind: "coins", amount: 100 },
  { day: 2, kind: "coins", amount: 150 },
  { day: 3, kind: "coins", amount: 200 },
  { day: 4, kind: "coins", amount: 250 },
  { day: 5, kind: "coins", amount: 300 },
  { day: 6, kind: "coins", amount: 350 },
  { day: 7, kind: "case", caseId: "rare-case" },
  { day: 8, kind: "coins", amount: 450 },
  { day: 9, kind: "coins", amount: 500 },
  { day: 10, kind: "coins", amount: 600 },
  { day: 11, kind: "coins", amount: 700 },
  { day: 12, kind: "coins", amount: 800 },
  { day: 13, kind: "coins", amount: 900 },
  { day: 14, kind: "case", caseId: "epic-case" },
  { day: 15, kind: "coins", amount: 1000 },
  { day: 16, kind: "coins", amount: 1100 },
  { day: 17, kind: "coins", amount: 1200 },
  { day: 18, kind: "coins", amount: 1300 },
  { day: 19, kind: "coins", amount: 1400 },
  { day: 20, kind: "coins", amount: 1500 },
  { day: 21, kind: "case", caseId: "rare-case" },
  { day: 22, kind: "coins", amount: 1600 },
  { day: 23, kind: "coins", amount: 1700 },
  { day: 24, kind: "coins", amount: 1800 },
  { day: 25, kind: "coins", amount: 1900 },
  { day: 26, kind: "coins", amount: 2000 },
  { day: 27, kind: "coins", amount: 2100 },
  { day: 28, kind: "case", caseId: "epic-case" },
  { day: 29, kind: "coins", amount: 2500 },
  { day: 30, kind: "limited" },
];

export function dailyRewardForStreak(streak: number): DailyReward {
  return DAILY_REWARDS[(streak - 1) % DAILY_REWARDS.length];
}

export function todayIndex(): number {
  return Math.floor(Date.now() / DAY_MS);
}

function toDayLabel(day: number): string {
  const suffix = day % 10 === 1 && day % 100 !== 11 ? "st" : day % 10 === 2 && day % 100 !== 12 ? "nd" : day % 10 === 3 && day % 100 !== 13 ? "rd" : "th";
  return `Day ${day}${suffix}`;
}

export interface SaveData {
  minutes: number;
  coins: number;
  totalCoinsEarned: number;
  totalClicks: number;
  casesOpened: number;
  owned: OwnedCursor[];
  equipped: string | null;
  upgrades: Record<UpgradeId, number>;
  inventory: Record<string, number>;
  stats: {
    bestCombo: number;
    coinsSpent: number;
    minutesSpent: number;
    pendingAutoCoins: number;
    partialMinute: number;
    combo: number;
    comboLastAt: number;
  };
  achievements: Record<string, number>;
  daily: { lastClaimDay: number; streak: number };
}

const DEFAULT_SAVE: SaveData = {
  minutes: 0,
  coins: 0,
  totalCoinsEarned: 0,
  totalClicks: 0,
  casesOpened: 0,
  owned: [],
  equipped: null,
  upgrades: { cursorPower: 0, autoClicker: 0, luck: 0 },
  inventory: {},
  stats: {
    bestCombo: 0,
    coinsSpent: 0,
    minutesSpent: 0,
    pendingAutoCoins: 0,
    partialMinute: 0,
    combo: 0,
    comboLastAt: 0,
  },
  achievements: {},
  daily: { lastClaimDay: 0, streak: 0 },
};

function readSave(): SaveData {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades ?? {}) },
      stats: { ...DEFAULT_SAVE.stats, ...(parsed.stats ?? {}) },
      inventory: parsed.inventory ?? {},
      owned: Array.isArray(parsed.owned) ? parsed.owned : [],
      achievements: parsed.achievements ?? {},
      daily: { ...DEFAULT_SAVE.daily, ...(parsed.daily ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

function persist(data: SaveData): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(data));
  } catch {
    /* storage may be unavailable — the in-memory game still works */
  }
}

interface OpenResult {
  ok: true;
  winner: GameCursor;
  usedFreeCase: boolean;
  paid: number;
}
interface FailResult {
  ok: false;
  reason: "funds" | "locked" | "none";
  message: string;
}
export type OpenOutcome = OpenResult | FailResult;

export interface ClaimOutcome {
  ok: boolean;
  reason?: "claimed";
  reward?: DailyReward;
  cursor?: GameCursor;
  streak: number;
}

interface GameStore extends SaveData {
  hydrated: boolean;
  pendingOpen: { caseId: string; winnerId: string; method: PayMethod } | null;

  hydrate: () => void;
  /** starts the RAF-driven game loop; returns a cleanup fn */
  start: () => () => void;
  /** per-frame accrual using delta time (never touches React state) */
  tick: (dtMs: number) => void;
  /** folds accrued deltas into the store at a throttled rate */
  commit: () => void;

  click: () => void;
  buyUpgrade: (id: UpgradeId) => { ok: boolean; reason?: "funds" | "max" };
  startOpen: (caseId: string, method: PayMethod) => OpenOutcome;
  finishOpen: () => void;
  equip: (id: string) => void;
  claimDaily: () => ClaimOutcome;
  ownCursor: (cursor: GameCursor) => void;
}

function evaluateNewAchievements(s: SaveData): string[] {
  const legendaryOwned = s.owned.filter((o) => getCursorRarity(o.id) === "legendary").length;
  const limitedOwned = s.owned.filter((o) => getCursorRarity(o.id) === "limited").length;
  const progression = useProgressionStore.getState();
  const snap: GameSnapshot = {
    minutes: s.minutes,
    coins: s.coins,
    totalCoinsEarned: s.totalCoinsEarned,
    totalClicks: s.totalClicks,
    casesOpened: s.casesOpened,
    ownedCount: s.owned.length,
    legendaryOwned,
    limitedOwned,
    bestCombo: s.stats.bestCombo,
    coinsSpent: s.stats.coinsSpent,
    minutesSpent: s.stats.minutesSpent,
    playtimeSeconds: progression.playtimeSeconds,
    launches: progression.launches,
    upgradeLevel: (id: UpgradeId) => s.upgrades[id] ?? 0,
  };

  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id]) continue;
    const done = CONDITION[a.id]?.(snap) ?? false;
    if (done) unlocked.push(a.id);
  }
  return unlocked;
}

function getCursorRarity(id: string): GameRarity {
  return CURSORS.find((c) => c.id === id)?.rarity ?? "common";
}

function grantAchievements(s: SaveData, newly: string[]): string[] {
  if (newly.length === 0) return [];
  const next = { ...s.achievements };
  const now = Date.now();
  for (const id of newly) next[id] = now;
  s.achievements = next;
  return newly;
}

const CONDITION: Record<string, (snap: GameSnapshot) => boolean> = {
  first_case: (s) => s.casesOpened >= 1,
  first_legendary: (s) => s.legendaryOwned >= 1,
  first_limited: (s) => s.limitedOwned >= 1,
  collector: (s) => s.ownedCount >= 10,
  cursor_master: (s) => s.ownedCount >= 50,
  millionaire: (s) => s.totalCoinsEarned >= 1_000_000,
  click_frenzy: (s) => s.totalClicks >= 10_000,
  case_addict: (s) => s.casesOpened >= 10,
  combo_king: (s) => s.bestCombo >= 200,
  time_lord: (s) => s.minutes >= 10_000,
  first_launch: (s) => s.launches >= 1,
  hour_marked: (s) => s.playtimeSeconds >= 60 * 60,
  five_hours: (s) => s.playtimeSeconds >= 5 * 60 * 60,
  day_runner: (s) => s.playtimeSeconds >= 24 * 60 * 60,
  week_warrior: (s) => s.playtimeSeconds >= 100 * 60 * 60,
  loyalist: (s) => s.launches >= 10,
  seasoned: (s) => s.launches >= 50,
};

/** Re-evaluates playtime/launch achievements whenever progression changes. */
useProgressionStore.subscribe((next, prev) => {
  if (next.playtimeSeconds === prev.playtimeSeconds && next.launches === prev.launches) {
    return;
  }
  const s = useGameStore.getState();
  const newly = evaluateNewAchievements(s);
  if (newly.length === 0) return;
  const nextSave = { ...s };
  grantAchievements(nextSave, newly);
  persist(nextSave);
  useGameStore.setState(nextSave);
});

let rafId: number | null = null;
let pendingAutoCoins = 0;
let pendingMinutes = 0;
let partialMinuteMs = 0;
let commitAccum = 0;
let lastPersist = 0;
let lastClickPersist = 0;

const COMMIT_MS = 250;
const PERSIST_MS = 1000;

export const useGameStore = create<GameStore>((set, get) => {
  const boot = readSave();
  partialMinuteMs = (boot.stats.partialMinute ?? 0) * 1000;
  pendingAutoCoins = boot.stats.pendingAutoCoins ?? 0;
  return {
  ...boot,
  hydrated: true,
  pendingOpen: null,

  hydrate: () => {
    const data = readSave();
    // Dropping in-flight accumulators prevents minutes/coins earned on the
    // previous account from leaking into the freshly loaded save slot.
    partialMinuteMs = (data.stats.partialMinute ?? 0) * 1000;
    pendingAutoCoins = data.stats.pendingAutoCoins ?? 0;
    pendingMinutes = 0;
    set({ ...data, hydrated: true });
  },

  start: () => {
    if (rafId !== null) {
      const existing = rafId;
      return () => {
        if (rafId === existing) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };
    }
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 3_600_000);
      last = now;
      get().tick(dt);
      commitAccum += dt;
      if (commitAccum >= COMMIT_MS) {
        commitAccum = 0;
        get().commit();
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
  },

  tick: (dtMs) => {
    const s = get();
    const visible =
      typeof document === "undefined" || document.visibilityState === "visible";
    if (visible && dtMs <= 2000) {
      partialMinuteMs += dtMs;
      if (partialMinuteMs >= 60000) {
        const whole = Math.floor(partialMinuteMs / 60000);
        partialMinuteMs -= whole * 60000;
        pendingMinutes += whole;
      }
    }
    const auto = autoCoinsPerSecond(s.upgrades.autoClicker, s.upgrades.cursorPower);
    if (auto > 0) pendingAutoCoins += (auto * dtMs) / 1000;
  },

  commit: () => {
    const s = get();
    const now = Date.now();
    const patch: Partial<SaveData> = {};
    let stats = s.stats;
    let statsChanged = false;

    if (pendingMinutes > 0) {
      patch.minutes = s.minutes + pendingMinutes;
      stats = { ...stats, minutesSpent: stats.minutesSpent + pendingMinutes };
      pendingMinutes = 0;
      statsChanged = true;
    }

    if (pendingAutoCoins >= 1) {
      const gain = Math.floor(pendingAutoCoins);
      if (gain > 0) {
        patch.coins = s.coins + gain;
        patch.totalCoinsEarned = s.totalCoinsEarned + gain;
        pendingAutoCoins -= gain;
      } else {
        pendingAutoCoins = 0;
      }
    }

    if (s.stats.combo > 0 && now - s.stats.comboLastAt > COMBO_WINDOW) {
      stats = { ...stats, combo: 0 };
      statsChanged = true;
    }

    if (patch.minutes === undefined && patch.coins === undefined && !statsChanged) {
      // Nothing user-visible changed. Persist the fractional accumulators so a
      // reload doesn't lose passive progress — without a store update that would
      // re-render every subscriber on every commit tick.
      if (now - lastPersist >= 2000) {
        lastPersist = now;
        const snapshot: SaveData = {
          ...s,
          stats: {
            ...s.stats,
            partialMinute: Math.floor(partialMinuteMs / 1000),
            pendingAutoCoins,
          },
        };
        persist(snapshot);
      }
      return;
    }

    if (statsChanged) patch.stats = stats;
    const next: SaveData = { ...s, ...patch };
    if (patch.stats) next.stats = stats;
    const newly = evaluateNewAchievements(next);
    grantAchievements(next, newly);
    if (now - lastPersist >= PERSIST_MS) {
      lastPersist = now;
      persist(next);
    }
    set(next);
  },

  click: () => {
    unlockAudio();
    const s = get();
    const combo = s.stats.combo + 1;
    const mult = comboMultiplier(combo);
    const perClick = coinsPerClick(s.upgrades.cursorPower);
    const gain = perClick * mult;

    sfx.click();
    if (combo % 50 === 0) sfx.combo();

    const next: SaveData = {
      ...s,
      coins: s.coins + gain,
      totalCoinsEarned: s.totalCoinsEarned + gain,
      totalClicks: s.totalClicks + 1,
      stats: {
        ...s.stats,
        combo,
        comboLastAt: Date.now(),
        bestCombo: Math.max(s.stats.bestCombo, combo),
      },
    };
    const newly = evaluateNewAchievements(next);
    grantAchievements(next, newly);
    const now = Date.now();
    if (now - lastClickPersist >= 750) {
      lastClickPersist = now;
      persist(next);
    }
    set(next);
  },

  buyUpgrade: (id) => {
    const s = get();
    const def = UPGRADES[id];
    const level = s.upgrades[id];
    if (level >= def.maxLevel) return { ok: false, reason: "max" };
    const cost = upgradeCost(def, level);
    if (s.coins < cost) return { ok: false, reason: "funds" };
    sfx.buy();
    const next: SaveData = {
      ...s,
      coins: s.coins - cost,
      upgrades: { ...s.upgrades, [id]: level + 1 },
      stats: { ...s.stats, coinsSpent: s.stats.coinsSpent + cost },
    };
    const newly = evaluateNewAchievements(next);
    grantAchievements(next, newly);
    persist(next);
    set(next);
    return { ok: true };
  },

  startOpen: (caseId, method) => {
    unlockAudio();
    const s = get();
    const def = getCase(caseId);
    if (!def) return { ok: false, reason: "none", message: "Unknown case." };

    let usedFreeCase = false;
    let paid = 0;
    const free = s.inventory[caseId] ?? 0;
    if (free > 0) {
      usedFreeCase = true;
    } else if (method === "minutes") {
      if (s.minutes < def.priceMinutes) {
        sfx.deny();
        return { ok: false, reason: "funds", message: "Not enough Minutes." };
      }
      paid = def.priceMinutes;
    } else {
      if (s.coins < def.priceCoins) {
        sfx.deny();
        return { ok: false, reason: "funds", message: "Not enough Coins." };
      }
      paid = def.priceCoins;
    }

    const rarity = rollRarity(def, s.upgrades.luck);
    const pool = cursorPool(rarity);
    const winner = pool[Math.floor(Math.random() * pool.length)];

    const next: SaveData = { ...s };
    if (usedFreeCase) {
      next.inventory = { ...s.inventory, [caseId]: free - 1 };
    } else if (method === "minutes") {
      next.minutes = s.minutes - paid;
      next.stats = { ...s.stats, minutesSpent: s.stats.minutesSpent + paid };
    } else {
      next.coins = s.coins - paid;
      next.stats = { ...s.stats, coinsSpent: s.stats.coinsSpent + paid };
    }

    persist(next);
    set({ ...next, pendingOpen: { caseId, winnerId: winner.id, method } });
    return { ok: true, winner, usedFreeCase, paid };
  },

  finishOpen: () => {
    const s = get();
    const pending = s.pendingOpen;
    if (!pending) return;
    const winner = CURSORS.find((c) => c.id === pending.winnerId);
    if (!winner) {
      set({ pendingOpen: null });
      return;
    }

    const next: SaveData = {
      ...s,
      casesOpened: s.casesOpened + 1,
    };
    // grant cursor
    const idx = next.owned.findIndex((o) => o.id === winner.id);
    if (idx >= 0) {
      next.owned = [...next.owned];
      next.owned[idx] = { ...next.owned[idx], dupes: next.owned[idx].dupes + 1 };
    } else {
      next.owned = [...next.owned, { id: winner.id, obtainedAt: Date.now(), dupes: 0 }];
    }

    const newly = evaluateNewAchievements(next);
    grantAchievements(next, newly);
    persist(next);
    set({ ...next, pendingOpen: null });
  },

  equip: (id) => {
    const s = get();
    if (!s.owned.some((o) => o.id === id)) return;
    sfx.equip();
    const next: SaveData = { ...s, equipped: id };
    persist(next);
    set(next);
  },

  ownCursor: (cursor) => {
    const s = get();
    const idx = s.owned.findIndex((o) => o.id === cursor.id);
    const next: SaveData = { ...s };
    if (idx >= 0) {
      next.owned = [...next.owned];
      next.owned[idx] = { ...next.owned[idx], dupes: next.owned[idx].dupes + 1 };
    } else {
      next.owned = [...next.owned, { id: cursor.id, obtainedAt: Date.now(), dupes: 0 }];
    }
    persist(next);
    set(next);
  },

  claimDaily: () => {
    unlockAudio();
    const s = get();
    const today = todayIndex();
    if (s.daily.lastClaimDay === today) {
      return { ok: false, reason: "claimed", streak: s.daily.streak };
    }
    const streak = s.daily.lastClaimDay === today - 1 ? s.daily.streak + 1 : 1;
    const reward = dailyRewardForStreak(streak);

    const next: SaveData = {
      ...s,
      daily: { lastClaimDay: today, streak },
    };

    if (reward.kind === "coins" && reward.amount) {
      next.coins = s.coins + reward.amount;
      next.totalCoinsEarned = s.totalCoinsEarned + reward.amount;
    } else if (reward.kind === "case" && reward.caseId) {
      next.inventory = { ...s.inventory, [reward.caseId]: (s.inventory[reward.caseId] ?? 0) + 1 };
    } else if (reward.kind === "limited") {
      const ownedLimited = new Set(s.owned.filter((o) => getCursorRarity(o.id) === "limited").map((o) => o.id));
      const candidates = LIMITED_CURSORS.filter((c) => !ownedLimited.has(c.id));
      if (candidates.length > 0) {
        const cursor = candidates[Math.floor(Math.random() * candidates.length)];
        next.owned = [...s.owned, { id: cursor.id, obtainedAt: Date.now(), dupes: 0 }];
        sfx.reward();
        const newly = evaluateNewAchievements(next);
        grantAchievements(next, newly);
        persist(next);
        set(next);
        return { ok: true, reward, cursor, streak };
      }
      next.coins = s.coins + 10_000;
      next.totalCoinsEarned = s.totalCoinsEarned + 10_000;
    }

    const newly = evaluateNewAchievements(next);
    grantAchievements(next, newly);
    persist(next);
    set(next);
    return { ok: true, reward, streak };
  },
};
});

/** True when the daily reward is still claimable today. */
export function canClaimDaily(daily: SaveData["daily"]): boolean {
  return daily.lastClaimDay !== todayIndex();
}

export { CURSOR_TOTAL, toDayLabel };
