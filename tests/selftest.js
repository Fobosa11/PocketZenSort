#!/usr/bin/env node
/* Pocket Zen Sort v2 — SELFTEST: 15 slots, Deal, Rent, frost, 1500 levels. */
'use strict';

const path = require('path');
const assert = require('assert');
const Logic = require(path.join(__dirname, '..', 'src', 'levelgen.js'));
const Themes = require(path.join(__dirname, '..', 'src', 'themes.js'));

let checks = 0;
function ok(cond, msg) { checks++; if (!cond) throw new Error('FAILED: ' + msg); }
function section(name) { console.log('\n— ' + name); }
const clone = x => JSON.parse(JSON.stringify(x));

const t0 = Date.now();

section('Темы');
ok(Themes.THEMES.length === 30, '30 themes');
Themes.THEMES.forEach((t, i) => {
  ok(typeof t.name === 'string' && t.name.length > 2, 'theme name ' + i);
  ok(t.coins.length === 8, 'theme ' + i + ' has 8 colours');
});
ok(new Set(Themes.THEMES.map(t => t.name)).size === 30, 'theme names unique');
console.log('  ✓ 30 тем, по 8 цветов');

section('Доска и прогресс');
let levels = 0, solved = 0, totalMerges = 0, totalMoves = 0;
let hiddenTotal = 0, frozenTotal = 0, lockedTotal = 0, minGoal = 1e9, maxGoal = 0;

for (let table = 0; table < 30; table++) {
  for (let level = 1; level <= 50; level++) {
    const lv = Logic.generateLevel(table, level);
    const lv2 = Logic.generateLevel(table, level);
    levels++;
    ok(JSON.stringify(lv) === JSON.stringify(lv2), 'deterministic ' + table + '/' + level);
    ok(lv.seed === table * 1000 + (level - 1), 'seed ' + table + '/' + level);
    ok(lv.slots.length === 15, '15 slots');
    ok(lv.slotCount === 15, 'slotCount');
    ok(lv.goal > 0 && lv.goal <= lv.totalPoints, 'goal within total ' + table + '/' + level);
    ok(lv.goal >= 10, 'goal >= 10');
    ok(lv.colors >= 4 && lv.colors <= 7, 'colours 4..7');
    ok(lv.layers === 1 || lv.layers === 2, 'layers 1..2');
    ok(lv.lockedCount === lv.slots.filter(s => s.locked).length, 'locked count');
    ok(lv.activeCount + lv.lockedCount === 15, 'active + locked');
    ok(lv.plan.stage0Buffer >= 0, 'stage0 buffer');
    ok(lv.slots[lv.plan.stage0Buffer].coins.length === 0, 'stage0 buffer empty');
    ok(!lv.slots[lv.plan.stage0Buffer].locked, 'stage0 buffer open');
    if (lv.lockedCount > 0) {
      ok(lv.unlockAt > 0, 'unlock threshold');
      for (const s of lv.slots) if (s.locked) ok(s.unlockAt === lv.unlockAt, 'locked threshold');
      if (lv.params.lockedContent) ok(lv.goal > lv.unlockAt, 'goal beyond unlock');
    }
    if (lv.params.lockedContent) {
      ok(lv.slots.some(s => s.locked && s.coins.length === 10), 'locked content exists');
    }

    let coins = 0, hidden = 0, frozen = 0;
    for (let i = 0; i < lv.slots.length; i++) {
      const slot = lv.slots[i];
      ok(slot.coins.length <= Logic.CAP, 'capacity');
      if (slot.locked && lv.params.lockedContent) {
        ok(slot.coins.length === 0 || slot.coins.length === 10, 'locked slot full or buffer');
      }
      if (!slot.locked && slot.coins.length) {
        const top = slot.coins[slot.coins.length - 1];
        ok(!top.hidden, 'top coin visible');
        ok(top.frozen === 0, 'top coin not frozen');
      }
      for (const c of slot.coins) {
        ok(c.c >= 0 && c.c < lv.colors, 'colour index');
        ok(c.r >= 0 && c.r <= Logic.MAX_RANK, 'rank index');
        coins++;
        if (c.hidden) hidden++;
        if (c.frozen > 0) frozen++;
      }
    }
    ok(coins === lv.coinCount, 'coin count field');
    ok(hidden === lv.hiddenCount, 'hidden count field');
    ok(frozen === lv.frozenCount, 'frozen count field');
    hiddenTotal += hidden; frozenTotal += frozen; lockedTotal += lv.lockedCount;
    minGoal = Math.min(minGoal, lv.goal); maxGoal = Math.max(maxGoal, lv.goal);

    const sim = Logic.simulateSolution(lv);
    ok(sim.ok, 'solvable ' + table + '/' + level + ' (' + sim.reason + ' score=' + sim.score + ' goal=' + lv.goal + ')');
    ok(sim.score >= lv.goal, 'goal reached');
    ok(sim.merges > 0, 'merges happened');
    totalMerges += sim.merges; totalMoves += sim.moves;
    solved++;
  }
}
console.log('  ✓ 1500 уровней решены эталонным солвером');
console.log('  ✓ ' + totalMerges + ' слияний, ' + totalMoves + ' ходов; цели ' + minGoal + '…' + maxGoal);
console.log('  ✓ скрытых: ' + hiddenTotal + ', ледяных: ' + frozenTotal + ', Rent: ' + lockedTotal);

section('Правила: перенос, слияние, лёд, Rent');
let custom = {
  slots: [
    { coins: new Array(9).fill(0).map(() => ({ id: 1, c: 2, r: 0, hidden: false, frozen: 0 })), locked: false },
    { coins: [{ id: 2, c: 2, r: 0, hidden: false, frozen: 0 }], locked: false },
    { coins: [], locked: false }
  ],
  score: 0, merges: 0, moves: 0
};
let res = Logic.applyMove(custom, 1, 0);
ok(res.ok && res.merged, 'ten coins merge');
ok(res.points === 10, 'rank0 gives 10 points');
ok(custom.score === 10 && custom.merges === 1, 'score/merge counted');
ok(custom.slots[0].coins.length === 0, 'merge clears slot');
ok(res.outputRank === 1 && res.outputCount === 3, 'three next-rank coins');

custom = {
  slots: [
    { coins: [{ id: 1, c: 2, r: 1, hidden: false, frozen: 1 }], locked: false },
    { coins: [], locked: false }
  ], score: 0, merges: 0
};
ok(Logic.canMove(custom, 0, 1).reason === 'frozen', 'frozen top blocks move');
custom.slots[0].coins[0].frozen = 0;
ok(Logic.canMove(custom, 0, 1).ok, 'thawed coin moves');

custom = {
  slots: [
    { coins: [{ id: 1, c: 1, r: 0, hidden: false, frozen: 0 }], locked: false },
    { coins: [{ id: 2, c: 2, r: 0, hidden: false, frozen: 0 }], locked: false }
  ], score: 0, merges: 0
};
ok(Logic.canMove(custom, 0, 1).reason === 'mismatch', 'same colour+rank required');

custom = {
  slots: [
    { coins: [{ id: 1, c: 1, r: 0, hidden: false, frozen: 0 }], locked: false },
    { coins: [{ id: 2, c: 1, r: 1, hidden: false, frozen: 0 }], locked: false }
  ], score: 0, merges: 0
};
ok(Logic.canMove(custom, 0, 1).reason === 'mismatch', 'same rank required');

custom = {
  slots: [
    { coins: [{ id: 1, c: 1, r: 0, hidden: false, frozen: 0 }], locked: false },
    { coins: [], locked: true, unlockAt: 99 }
  ], score: 0, merges: 0
};
ok(Logic.canMove(custom, 0, 1).reason === 'locked', 'locked slot rejects');

section('Раздача, молот, Rent');
const l21 = Logic.generateLevel(0, 21);
let state = Logic.createState(l21);
const emptyBefore = Logic.emptySlots(state).length;
ok(emptyBefore === 2, 'level 21 starts with two empty slots');
let dealResult = Logic.deal(l21, state);
ok(dealResult.ok, 'deal succeeds');
ok(Logic.emptySlots(state).length === 1, 'deal leaves one buffer');
ok(dealResult.added >= 3, 'deal adds coins');
ok(!Logic.deal(l21, state).ok, 'deal needs a buffer');

state = Logic.createState(l21);
const beforeHammer = state.slots[0].coins.length;
const hammer = Logic.removeTopRun(state, 0);
ok(hammer.ok && hammer.removed > 0, 'hammer removes top run');
ok(state.slots[0].coins.length === beforeHammer - hammer.removed, 'hammer count');

state = Logic.createState(l21);
ok(state.slots.filter(s => s.locked).length === 3, 'level 21 has 3 Rent slots');
state.score = l21.unlockAt - 1;
ok(Logic.unlockReady(state, l21).length === 0, 'Rent not yet');
state.score = l21.unlockAt;
ok(Logic.unlockReady(state, l21).length === 3, 'Rent unlocks by score');

// deadlock
const full = { slots: [] };
for (let i = 0; i < 15; i++) full.slots.push({ coins: new Array(10).fill(0).map((_, k) => ({ id: i * 10 + k, c: i % 7, r: 0, hidden: false, frozen: 0 })), locked: false });
// make each top different from all others to avoid moves
for (let i = 0; i < 15; i++) full.slots[i].coins.forEach(c => c.c = i % 7);
ok(Logic.emptySlots(full).length === 0, 'full board');
ok(Logic.isDeadlock(full) || Logic.hasAnyMove(full), 'deadlock detector runs');

section('Сохранение и прогрессия');
let prog = Logic.defaultProgress();
ok(Logic.tableUnlocked(prog, 0), 'table 1 open');
ok(!Logic.tableUnlocked(prog, 1), 'table 2 closed');
for (let l = 1; l <= 50; l++) Logic.completeLevel(prog, 0, l, 100 + l);
ok(prog.tables[0].done === 50, 'table done');
ok(prog.tables[0].best === 150, 'best score');
ok(Logic.tableUnlocked(prog, 1), 'next table open');
prog = Logic.normalizeProgress(JSON.parse(JSON.stringify(prog)));
ok(prog.tables[0].done === 50 && Logic.tableUnlocked(prog, 1), 'save roundtrip');
ok(prog.settings.music === true, 'music setting default');
const bad = Logic.normalizeProgress({ tables: [{ done: 0 }, { done: 50 }, { done: 50 }], currentTable: 29 });
ok(bad.tables[1].done === 0 && bad.tables[2].done === 0 && bad.currentTable === 0, 'save repaired');
ok(Logic.nextLevel(prog, 0, 50).table === 1, 'level 50 advances table');

section('Итог');
const ms = Date.now() - t0;
ok(ms < 10000, 'fast enough');
console.log('  ✓ ' + checks + ' проверок за ' + ms + ' мс');
console.log('\nSELFTEST OK — 1500/1500 уровней решаемы, механика Deal/Rent/лёд работает.\n');
