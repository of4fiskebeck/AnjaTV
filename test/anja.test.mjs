import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('Anja-sitatene får plass og er unike', () => {
  const w = {}; new Function('window', readFileSync(new URL('../public/anja.js', import.meta.url), 'utf8'))(w);
  const alle = [...w.ANJA.sitater, ...Object.values(w.ANJA.dager)];
  for (const s of alle) { assert.ok(s.length <= 110, s); assert.match(s, /Anja/i, s); }
  assert.equal(new Set(alle).size, alle.length);
});
