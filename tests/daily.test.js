import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickRound } from '../src/daily.js';

const prompts = Array.from({ length: 14 }, (_, i) => ({ id: `p${i}` }));
const bank = {
  launchDate: '2026-12-12',
  prompts,
  rounds: [prompts.slice(0, 7).map((p) => p.id), prompts.slice(7).map((p) => p.id)],
};
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test('launch day is round 1 with its seven prompts in order', () => {
  const r = pickRound(at(2026, 12, 12), bank);
  assert.equal(r.number, 1);
  assert.equal(r.dayKey, '2026-12-12');
  assert.deepEqual(r.prompts.map((p) => p.id), bank.rounds[0]);
});
test('the next day is round 2', () => {
  assert.equal(pickRound(at(2026, 12, 13), bank).number, 2);
  assert.deepEqual(pickRound(at(2026, 12, 13), bank).prompts.map((p) => p.id), bank.rounds[1]);
});
test('any time on the same local date gives the same round', () => {
  assert.equal(pickRound(at(2026, 12, 13, 0), bank).number, 2);
  assert.equal(pickRound(at(2026, 12, 13, 23), bank).number, 2);
});
test('before launch still returns round 1', () => {
  const r = pickRound(at(2026, 11, 1), bank);
  assert.equal(r.number, 1);
  assert.equal(r.prompts.length, 7);
});
test('after the last round the prompts wrap and the number keeps counting', () => {
  const r = pickRound(at(2026, 12, 14), bank);
  assert.equal(r.number, 3);
  assert.deepEqual(r.prompts.map((p) => p.id), bank.rounds[0]);
});
test('counts correctly across a clock change and a year end', () => {
  assert.equal(pickRound(at(2027, 3, 15), bank).number, 94);
});

test('a hand-picked set for a date wins over the rotation, for that date only', async () => {
  const { pickRound } = await import('../src/daily.js');
  const bank = {
    launchDate: '2026-12-12', prompts: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    rounds: [['a'], ['b']], specials: { '2026-12-14': ['c', 'a'] },
  };
  assert.deepEqual(pickRound(new Date(2026, 11, 14), bank).prompts.map((p) => p.id), ['c', 'a']);
  assert.equal(pickRound(new Date(2026, 11, 14), bank).number, 3);
  assert.deepEqual(pickRound(new Date(2026, 11, 15), bank).prompts.map((p) => p.id), ['b']);
});

test('every hand-picked set names seven real prompts', async () => {
  const { PROMPTS, SPECIAL_DAYS } = await import('../src/questions.js');
  const ids = new Set(PROMPTS.map((p) => p.id));
  for (const [day, set] of Object.entries(SPECIAL_DAYS)) {
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(set.length, 7);
    assert.equal(new Set(set).size, 7);
    for (const id of set) assert.ok(ids.has(id), id);
  }
});
