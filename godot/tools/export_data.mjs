#!/usr/bin/env node
/** Export the proven 1500 levels and 30 themes for the Godot port. */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..', '..');
const Logic = require(path.join(ROOT, 'src', 'levelgen.js'));
const Themes = require(path.join(ROOT, 'src', 'themes.js'));
const OUT = path.join(ROOT, 'godot', 'data');
fs.mkdirSync(OUT, { recursive: true });

const themes = Themes.THEMES.map((t, i) => ({
  index: i, name: t.name, short: t.short,
  bgTop: t.bgTop, bgBottom: t.bgBottom, table: t.table, table2: t.table2,
  well: t.well, rim: t.rim, accent: t.accent, particle: t.particle,
  coins: t.coins
}));

const levels = [];
for (let table = 0; table < 30; table++) {
  for (let level = 1; level <= 50; level++) {
    const lv = Logic.generateLevel(table, level);
    levels.push({
      seed: lv.seed, table, level, goal: lv.goal, unlockAt: lv.unlockAt,
      colorCount: lv.colors, slotCount: lv.slotCount, totalPoints: lv.totalPoints,
      hiddenCount: lv.hiddenCount, frozenCount: lv.frozenCount,
      groupCount: lv.plan.groups.length,
      slots: lv.slots.map(s => ({
        locked: s.locked, u: s.unlockAt,
        coins: s.coins.map(c => [c.c, c.r, c.hidden ? 1 : 0, c.frozen | 0])
      }))
    });
  }
}

const data = { version: 3, themes, levels };
const raw = Buffer.from(JSON.stringify(data), 'utf8');
const gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(path.join(OUT, 'themes.json'), JSON.stringify({ themes }, null, 2));
fs.writeFileSync(path.join(OUT, 'levels.json'), JSON.stringify({ levels }));
fs.writeFileSync(path.join(OUT, 'levels.json.gz'), gz);
console.log('levels', levels.length, 'raw', (raw.length / 1024 / 1024).toFixed(2), 'MB',
  'gzip', (gz.length / 1024).toFixed(1), 'KB');
