/* Pocket Zen Sort v2 — Pocket Sort-like 15-slot merge puzzle.
 *
 * Rules: move a top group of the same colour AND denomination; a slot holds 10;
 * ten identical coins merge into three coins of the next denomination and fill
 * the level progress bar. Deal fills empty slots, Rent slots unlock with score.
 *
 * Every level is constructed from a known solution: groups are split across
 * pairs of slots on two layers. A dedicated empty buffer gathers the chunks of
 * one group, the tenth coin merges the stack (three higher coins fly to the
 * progress bank) and frees the buffer again. Thus all 1500 levels are solvable.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PZSLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CAP = 10;
  const SLOT_COUNT = 15;
  const GRID_COLS = 5;
  const GRID_ROWS = 3;
  const MAX_RANK = 5;
  const RANK_VALUES = [1, 5, 25, 100, 500, 2500];
  const MERGE_POINTS = [10, 30, 80, 200, 500, 1200];

  const SAVE_KEY = 'pzs_save_v2';
  const SAVE_VERSION = 2;
  const LEVELS_PER_TABLE = 50;
  const TABLES = 30;

  /* ---------- deterministic RNG ---------- */
  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(seed) {
    let x = (seed | 0) ^ 0x9E3779B9;
    x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B);
    x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35);
    return (x ^ (x >>> 16)) >>> 0;
  }
  const randInt = (rng, n) => Math.floor(rng() * n);
  const pick = (rng, a) => a[randInt(rng, a.length)];
  function shuffleInPlace(rng, a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(rng, i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pointsForRank(r) { return MERGE_POINTS[Math.max(0, Math.min(MAX_RANK, r))]; }

  /* ---------- difficulty ---------- */
  function paramsFor(level) {
    if (level <= 10) {
      return {
        active: 10, locked: 5, pairs: 4, lockedPairs: 0, layers: 1,
        colors: 4, ranks: [0, 0], ratio: 0, goalGroups: [1, 1, 1, 2, 2, 2, 2, 3, 3, 3][level - 1],
        mystery: 0, frozen: 0, lockedContent: false, unlockAt: 10
      };
    }
    if (level <= 20) {
      return {
        active: 10, locked: 5, pairs: 4, lockedPairs: 2, layers: 2,
        colors: level <= 15 ? 4 : 5, ranks: [0, 1], ratio: level <= 15 ? 0.70 : 0.68,
        goalGroups: 0, mystery: 0.24, frozen: 0, lockedContent: true, unlockAt: 20
      };
    }
    if (level <= 30) {
      return {
        active: 12, locked: 3, pairs: 5, lockedPairs: 1, layers: 2,
        colors: level <= 25 ? 5 : 6, ranks: [0, 1], ratio: 0.82,
        goalGroups: 0, mystery: 0.32, frozen: 1, lockedContent: true, unlockAt: 20
      };
    }
    if (level <= 40) {
      return {
        active: 15, locked: 0, pairs: 7, lockedPairs: 0, layers: 2,
        colors: 7, ranks: level <= 35 ? [0, 1] : [1, 2], ratio: level <= 35 ? 0.75 : 0.79,
        goalGroups: 0, mystery: 0.42, frozen: level <= 35 ? 1 : 2, lockedContent: false, unlockAt: 0
      };
    }
    return {
      active: 15, locked: 0, pairs: 7, lockedPairs: 0, layers: 2,
      colors: 7, ranks: [1, 2], ratio: level === 50 ? 0.88 : (level <= 45 ? 0.82 : 0.85),
      goalGroups: 0, mystery: 0.52, frozen: 2, lockedContent: false, unlockAt: 0
    };
  }

  function addCoins(slot, color, rank, count, nextId, flags) {
    for (let i = 0; i < count; i++) {
      slot.coins.push({
        id: nextId.v++,
        c: color,
        r: rank,
        hidden: !!(flags && flags.hidden),
        frozen: (flags && flags.frozen) || 0
      });
    }
  }

  function groupColorOrders(rng, count, palette) {
    const base = [];
    for (let i = 0; i < palette; i++) base.push(i);
    shuffleInPlace(rng, base);
    const out = [];
    for (let i = 0; i < count; i++) out.push(base[i % base.length]);
    return out;
  }

  function generateLevel(tableIndex, levelNumber) {
    if (!(tableIndex >= 0 && tableIndex < TABLES)) throw new Error('Bad table ' + tableIndex);
    if (!(levelNumber >= 1 && levelNumber <= LEVELS_PER_TABLE)) throw new Error('Bad level ' + levelNumber);
    const seed = tableIndex * 1000 + (levelNumber - 1);
    const rng = mulberry32(hashSeed(seed));
    const p = paramsFor(levelNumber);

    const slots = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      slots.push({ coins: [], locked: false, unlockAt: 0 });
    }

    // active slots are the first p.active indices; locked slots follow.
    const activeSlots = [];
    for (let i = 0; i < p.active; i++) activeSlots.push(i);
    const lockedSlots = [];
    for (let i = p.active; i < SLOT_COUNT; i++) lockedSlots.push(i);

    const stage0Used = p.pairs * 2;
    const stage0PairSlots = activeSlots.slice(0, stage0Used);
    const stage0Empty = activeSlots.slice(stage0Used);
    const stage0Buffer = stage0Empty[0];

    const stage1Used = p.lockedPairs * 2;
    const stage1PairSlots = lockedSlots.slice(0, stage1Used);
    const stage1Empty = lockedSlots.slice(stage1Used);
    const stage1Buffer = stage1Empty[0];

    if (p.locked && p.lockedContent) {
      for (const s of lockedSlots) { slots[s].locked = true; slots[s].unlockAt = p.unlockAt; }
    } else if (p.locked) {
      // Early Rent slots are empty, but still padlocked until the first merge.
      for (const s of lockedSlots) { slots[s].locked = true; slots[s].unlockAt = p.unlockAt; }
    }

    const nextId = { v: 0 };
    const groups = [];

    function buildStage(stageIndex, pairSlots, pairCount, layers, rank0, rank1, palette, buffer, lockedContent, frozen, mystery) {
      const color0 = groupColorOrders(rng, pairCount, palette);
      const color1 = groupColorOrders(rng, pairCount, palette);
      for (let i = 0; i < pairCount; i++) {
        if (color1[i] === color0[i]) color1[i] = (color1[i] + 1) % palette;
      }
      for (let i = 0; i < pairCount; i++) {
        const a = pairSlots[i * 2], b = pairSlots[i * 2 + 1];
        const x = 2 + randInt(rng, 7); // 2..8
        // bottom layer 0: may be hidden/frozen; it becomes accessible later
        const lowFlags = layers > 1
          ? { hidden: rng() < mystery, frozen: rng() < 0.5 ? frozen : 0 }
          : null;
        addCoins(slots[a], color0[i], rank0, x, nextId, lowFlags);
        addCoins(slots[b], color0[i], rank0, CAP - x, nextId, lowFlags);
        groups.push({
          stage: stageIndex, layer: 0, a: a, b: b, color: color0[i], rank: rank0,
          chunks: [x, CAP - x], points: pointsForRank(rank0), buffer: buffer
        });
        if (layers > 1) {
          // complementary split -> both slots hold exactly 10 coins.
          // layer 1 is the visible top layer and is never frozen at start.
          addCoins(slots[a], color1[i], rank1, CAP - x, nextId);
          addCoins(slots[b], color1[i], rank1, x, nextId);
          groups.push({
            stage: stageIndex, layer: 1, a: a, b: b, color: color1[i], rank: rank1,
            chunks: [CAP - x, x], points: pointsForRank(rank1), buffer: buffer
          });
        }
      }
    }

    buildStage(0, stage0PairSlots, p.pairs, p.layers, p.ranks[0], p.ranks[1],
      p.colors, stage0Buffer, false, p.frozen, p.mystery);

    if (p.lockedContent && p.lockedPairs > 0) {
      const r0 = p.ranks[1], r1 = p.ranks[1];
      buildStage(1, stage1PairSlots, p.lockedPairs, p.layers, r0, r1,
        p.colors, stage1Buffer, true, p.frozen, p.mystery);
    }

    // Known solution order: stage 0 layer 0, stage 0 layer 1, stage 1 layer 0, stage 1 layer 1.
    groups.sort(function (g1, g2) {
      if (g1.stage !== g2.stage) return g1.stage - g2.stage;
      return g2.layer - g1.layer; // top layer first, then the buried layer
    });
    const solution = groups.map(function (g) {
      return { from: g.a, to: g.buffer, group: g, stage: g.stage, layer: g.layer };
    });

    let totalPoints = 0;
    for (const g of groups) totalPoints += g.points;
    let goal;
    if (p.goalGroups) {
      goal = p.goalGroups * pointsForRank(0);
    } else if (p.lockedContent) {
      // stage 0 points
      let stage0Points = 0;
      for (const g of groups) if (g.stage === 0) stage0Points += g.points;
      goal = Math.max(stage0Points + 10, Math.round(totalPoints * p.ratio / 10) * 10);
    } else {
      goal = Math.round(totalPoints * p.ratio / 10) * 10;
    }
    goal = Math.max(10, Math.min(totalPoints, goal));

    // Counts
    let hiddenCount = 0, frozenCount = 0, coinCount = 0;
    for (const slot of slots) {
      for (const coin of slot.coins) {
        if (coin.hidden) hiddenCount++;
        if (coin.frozen > 0) frozenCount++;
        coinCount++;
      }
    }

    return {
      seed: seed,
      table: tableIndex,
      level: levelNumber,
      totalLevels: LEVELS_PER_TABLE,
      slots: slots,
      slotCount: SLOT_COUNT,
      activeCount: p.active,
      lockedCount: p.locked,
      grid: { cols: GRID_COLS, rows: GRID_ROWS },
      colors: p.colors,
      layers: p.layers,
      goal: goal,
      totalPoints: totalPoints,
      hiddenCount: hiddenCount,
      frozenCount: frozenCount,
      coinCount: coinCount,
      unlockAt: p.unlockAt,
      zen: levelNumber === 50,
      params: p,
      plan: {
        stage0Buffer: stage0Buffer,
        stage1Buffer: p.lockedContent ? stage1Buffer : -1,
        stage0Empty: stage0Empty,
        stage1Empty: stage1Empty,
        groups: groups,
        solution: solution
      }
    };
  }

  /* ---------- rules ---------- */
  function cloneCoins(coins) {
    return coins.map(function (c) {
      return { id: c.id, c: c.c, r: c.r, hidden: !!c.hidden, frozen: c.frozen || 0 };
    });
  }
  function cloneSlots(slots) {
    return slots.map(function (s) {
      return { coins: cloneCoins(s.coins), locked: !!s.locked, unlockAt: s.unlockAt || 0 };
    });
  }
  function createState(level) {
    return {
      slots: cloneSlots(level.slots),
      score: 0,
      merges: 0,
      moves: 0,
      dealIndex: 0,
      dealCount: 0,
      hammerCount: 0
    };
  }
  function cloneState(state) {
    return {
      slots: cloneSlots(state.slots),
      score: state.score || 0,
      merges: state.merges || 0,
      moves: state.moves || 0,
      dealIndex: state.dealIndex || 0,
      dealCount: state.dealCount || 0,
      hammerCount: state.hammerCount || 0
    };
  }
  function topRun(coins) {
    if (!coins.length) return { c: -1, r: -1, count: 0, frozen: false };
    const top = coins[coins.length - 1];
    if (top.frozen > 0) return { c: top.c, r: top.r, count: 0, frozen: true };
    let n = 1;
    for (let i = coins.length - 2; i >= 0; i--) {
      const x = coins[i];
      if (x.c !== top.c || x.r !== top.r || x.frozen > 0) break;
      n++;
    }
    return { c: top.c, r: top.r, count: n, frozen: false };
  }
  function isUniform(coins) {
    if (!coins.length) return false;
    const c = coins[0].c, r = coins[0].r;
    for (let i = 1; i < coins.length; i++) if (coins[i].c !== c || coins[i].r !== r) return false;
    return true;
  }
  function canMove(state, from, to) {
    if (from === to) return { ok: false, reason: 'same' };
    if (from < 0 || to < 0 || from >= state.slots.length || to >= state.slots.length) return { ok: false, reason: 'bounds' };
    const a = state.slots[from], b = state.slots[to];
    if (a.locked || b.locked) return { ok: false, reason: 'locked' };
    if (!a.coins.length) return { ok: false, reason: 'empty-source' };
    const run = topRun(a.coins);
    if (run.frozen) return { ok: false, reason: 'frozen' };
    if (b.coins.length + run.count > CAP) return { ok: false, reason: 'overflow' };
    if (b.coins.length) {
      const top = b.coins[b.coins.length - 1];
      if (top.c !== run.c || top.r !== run.r || top.frozen > 0) return { ok: false, reason: 'mismatch' };
    }
    return { ok: true, run: run };
  }
  function thawAll(state) {
    for (const slot of state.slots) {
      for (const coin of slot.coins) if (coin.frozen > 0) coin.frozen--;
    }
  }
  function unlockReady(state, level) {
    const unlocked = [];
    for (let s = 0; s < state.slots.length; s++) {
      const slot = state.slots[s];
      if (slot.locked && (state.score || 0) >= slot.unlockAt) {
        slot.locked = false;
        unlocked.push(s);
      }
    }
    return unlocked;
  }
  function applyMove(state, from, to) {
    const check = canMove(state, from, to);
    if (!check.ok) return { ok: false, reason: check.reason };
    const a = state.slots[from], b = state.slots[to];
    const run = check.run;
    const moving = a.coins.splice(a.coins.length - run.count, run.count);
    for (const coin of moving) b.coins.push(coin);
    if (b.coins.length === CAP && isUniform(b.coins)) {
      const c = b.coins[0].c, r = b.coins[0].r;
      b.coins.length = 0;
      state.score = (state.score || 0) + pointsForRank(r);
      state.merges = (state.merges || 0) + 1;
      thawAll(state);
      const unlocked = unlockReady(state, null);
      return {
        ok: true, merged: true, points: pointsForRank(r), outputRank: Math.min(MAX_RANK, r + 1),
        outputCount: r >= MAX_RANK ? 0 : 3, cleared: 10, moving: moving, color: c,
        unlocked: unlocked, from: from, to: to
      };
    }
    return { ok: true, merged: false, moving: moving, from: from, to: to };
  }
  function emptySlots(state) {
    const out = [];
    for (let i = 0; i < state.slots.length; i++) {
      const s = state.slots[i];
      if (!s.locked && s.coins.length === 0) out.push(i);
    }
    return out;
  }
  function hasAnyMove(state) {
    for (let i = 0; i < state.slots.length; i++) {
      for (let j = 0; j < state.slots.length; j++) {
        if (i !== j && canMove(state, i, j).ok) return true;
      }
    }
    return false;
  }
  function isDeadlock(state) {
    return emptySlots(state).length === 0 && !hasAnyMove(state);
  }
  function revealTops(state) {
    const revealed = [];
    for (let s = 0; s < state.slots.length; s++) {
      const coins = state.slots[s].coins;
      if (coins.length) {
        const top = coins[coins.length - 1];
        if (top.hidden) { top.hidden = false; revealed.push(s); }
      }
    }
    return revealed;
  }

  /* Deal: fill every empty slot except one, so a buffer always remains. */
  function deal(level, state) {
    const empties = emptySlots(state);
    if (empties.length <= 1) return { ok: false, reason: 'need-empty', added: 0 };
    const rng = mulberry32(hashSeed(level.seed * 131 + state.dealIndex * 917 + 5));
    state.dealIndex = (state.dealIndex || 0) + 1;
    shuffleInPlace(rng, empties);
    const reserve = empties[empties.length - 1];
    const fill = empties.slice(0, empties.length - 1);
    let added = 0;
    const topColors = [];
    for (const slot of state.slots) {
      if (slot.coins.length) topColors.push(slot.coins[slot.coins.length - 1].c);
    }
    for (const slotIndex of fill) {
      const color = (topColors.length && rng() < 0.6) ? pick(rng, topColors) : randInt(rng, level.colors);
      const count = 3 + randInt(rng, 3);
      for (let i = 0; i < count; i++) {
        state.slots[slotIndex].coins.push({
          id: 100000 + state.dealIndex * 100 + added,
          c: color, r: 0, hidden: false, frozen: 0
        });
        added++;
      }
    }
    state.dealCount = (state.dealCount || 0) + 1;
    return { ok: true, added: added, filled: fill, reserve: reserve };
  }

  /* Hammer booster: removes the entire visible top run. */
  function removeTopRun(state, slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot || slot.locked || !slot.coins.length) return { ok: false, removed: 0 };
    const run = topRun(slot.coins);
    const n = Math.max(1, run.count);
    const removed = slot.coins.splice(slot.coins.length - n, n);
    state.hammerCount = (state.hammerCount || 0) + 1;
    return { ok: true, removed: removed.length, coins: removed };
  }

  function shuffleStacks(state, rng) {
    const idx = [];
    for (let i = 0; i < state.slots.length; i++) if (!state.slots[i].locked) idx.push(i);
    const vals = idx.map(i => state.slots[i]);
    shuffleInPlace(rng, vals);
    for (let k = 0; k < idx.length; k++) state.slots[idx[k]] = vals[k];
    return idx;
  }

  /* ---------- verification ---------- */
  function simulateSolution(level) {
    const state = createState(level);
    let moveCount = 0;
    let mergeCount = 0;
    let maxScore = 0;
    for (const entry of level.plan.solution) {
      if (state.score >= level.goal) break;
      const g = entry.group;
      if (state.slots[g.a].locked || state.slots[g.b].locked) {
        return { ok: false, reason: 'locked', group: g, score: state.score };
      }
      let res = applyMove(state, g.a, g.buffer);
      if (!res.ok) return { ok: false, reason: res.reason, side: 'a', group: g, score: state.score };
      moveCount++;
      res = applyMove(state, g.b, g.buffer);
      if (!res.ok) return { ok: false, reason: res.reason, side: 'b', group: g, score: state.score };
      moveCount++;
      if (!res.merged) return { ok: false, reason: 'no-merge', group: g, score: state.score };
      mergeCount++;
      maxScore = state.score;
    }
    return {
      ok: state.score >= level.goal,
      score: state.score, goal: level.goal, merges: mergeCount,
      moves: moveCount, state: state
    };
  }

  /* ---------- save ---------- */
  function defaultProgress() {
    const tables = [];
    for (let i = 0; i < TABLES; i++) tables.push({ done: 0, best: 0 });
    return {
      v: SAVE_VERSION,
      currentTable: 0,
      tables: tables,
      settings: { sound: true, music: true, vibration: true, quality: 'auto', sleepMode: false, zoom: 100 },
      totalMerges: 0,
      totalCoins: 0,
      lastPlayed: { table: 0, level: 1 }
    };
  }
  function normalizeProgress(raw) {
    const out = defaultProgress();
    if (!raw || typeof raw !== 'object') return out;
    out.currentTable = Math.max(0, Math.min(TABLES - 1, raw.currentTable | 0));
    if (Array.isArray(raw.tables)) {
      for (let i = 0; i < TABLES; i++) {
        const t = raw.tables[i];
        out.tables[i].done = t && t.done ? Math.max(0, Math.min(50, t.done | 0)) : 0;
        out.tables[i].best = t && t.best ? Math.max(0, t.best | 0) : 0;
      }
    }
    for (let i = 1; i < TABLES; i++) {
      if (out.tables[i - 1].done < 50) {
        for (let j = i; j < TABLES; j++) { out.tables[j].done = 0; out.tables[j].best = 0; }
        break;
      }
    }
    if (raw.settings && typeof raw.settings === 'object') {
      out.settings.sound = raw.settings.sound !== false;
      out.settings.music = raw.settings.music !== false;
      out.settings.vibration = raw.settings.vibration !== false;
      out.settings.sleepMode = raw.settings.sleepMode === true;
      out.settings.zoom = Math.max(80, Math.min(130, (raw.settings.zoom | 0) || 100));
      out.settings.quality = ['auto', 'high', 'eco'].indexOf(raw.settings.quality) >= 0 ? raw.settings.quality : 'auto';
    }
    out.totalMerges = Math.max(0, raw.totalMerges | 0);
    out.totalCoins = Math.max(0, raw.totalCoins | 0);
    if (raw.lastPlayed) {
      out.lastPlayed.table = Math.max(0, Math.min(TABLES - 1, raw.lastPlayed.table | 0));
      out.lastPlayed.level = Math.max(1, Math.min(50, raw.lastPlayed.level | 0));
    }
    out.currentTable = Math.max(0, Math.min(out.currentTable, highestUnlockedTable(out)));
    return out;
  }
  function tableUnlocked(progress, table) {
    if (table <= 0) return true;
    return progress.tables[table - 1] && progress.tables[table - 1].done >= 50;
  }
  function highestUnlockedTable(progress) {
    let t = 0;
    while (t + 1 < TABLES && tableUnlocked(progress, t + 1)) t++;
    return t;
  }
  function levelUnlocked(progress, table, level) {
    if (!tableUnlocked(progress, table)) return false;
    return level <= Math.min(50, (progress.tables[table].done || 0) + 1);
  }
  function completeLevel(progress, table, level, score) {
    const before = progress.tables[table].done;
    if (level > before) progress.tables[table].done = Math.min(50, level);
    if (score && score > progress.tables[table].best) progress.tables[table].best = score;
    return progress.tables[table].done > before;
  }
  function nextLevel(progress, table, level) {
    if (level < 50) return { table: table, level: level + 1 };
    if (table + 1 < TABLES) return { table: table + 1, level: 1 };
    return { table: table, level: 50 };
  }

  return {
    CAP, SLOT_COUNT, GRID_COLS, GRID_ROWS, MAX_RANK, RANK_VALUES, MERGE_POINTS,
    TABLES, LEVELS_PER_TABLE, SAVE_KEY, SAVE_VERSION,
    mulberry32, hashSeed, paramsFor, generateLevel, pointsForRank,
    cloneCoins, cloneSlots, cloneState, createState,
    topRun, isUniform, canMove, applyMove, emptySlots, hasAnyMove,
    isDeadlock, revealTops, deal, removeTopRun, shuffleStacks, unlockReady,
    simulateSolution,
    defaultProgress, normalizeProgress, tableUnlocked, highestUnlockedTable,
    levelUnlocked, completeLevel, nextLevel
  };
});
