import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOOR_METRES, MAX_ANSWER_METRES, MAX_TYPED, RANKS,
  rankFor, floorsFor, judge, createRound, shareText,
} from '../src/round.js';

const prompt = (id) => ({
  id,
  prompt: 'Name a sport',
  answers: [
    { answer: 'Football', share: 45, accept: [] },
    { answer: 'Tennis', share: 20, accept: [] },
    { answer: 'Golf', share: 7, accept: [] },
    { answer: 'Wrestling', share: 4, accept: [] },
  ],
});
const seven = () => ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(prompt);
// Metres for each answer above: Football 5 floors, Tennis 30, Golf 43, Wrestling 46.
const M = { football: 20, tennis: 120, golf: 172, wrestling: 184 };

test('constants', () => {
  assert.equal(FLOOR_METRES, 4);
  assert.equal(MAX_ANSWER_METRES, 196);
  assert.equal(MAX_TYPED, 60);
});
test('the rank table', () => {
  assert.deepEqual(RANKS, {
    helipad: { key: 'helipad', name: 'Helipad', symbol: '🟥', remark: 'Almost nobody says this.' },
    express: { key: 'express', name: 'Express lift', symbol: '🟧', remark: 'Not many think of this.' },
    lift: { key: 'lift', name: 'Lift', symbol: '🟨', remark: 'Plenty of people say this.' },
    stairs: { key: 'stairs', name: 'Stairs', symbol: '🟦', remark: 'The answer everyone says.' },
    street: { key: 'street', name: 'Street level', symbol: '⬜', remark: 'Not one of the answers.' },
  });
});
test('rank edges', () => {
  assert.equal(rankFor(0), RANKS.helipad);
  assert.equal(rankFor(4.9), RANKS.helipad);
  assert.equal(rankFor(5), RANKS.express);
  assert.equal(rankFor(14.9), RANKS.express);
  assert.equal(rankFor(15), RANKS.lift);
  assert.equal(rankFor(29.9), RANKS.lift);
  assert.equal(rankFor(30), RANKS.stairs);
  assert.equal(rankFor(100), RANKS.stairs);
  assert.equal(rankFor(null), RANKS.street);
  assert.equal(rankFor(undefined), RANKS.street);
});
test('floors: round(50 - share) kept between 3 and 49', () => {
  assert.equal(floorsFor(0), 49);
  assert.equal(floorsFor(1), 49);
  assert.equal(floorsFor(2), 48);
  assert.equal(floorsFor(4.9), 45);
  assert.equal(floorsFor(13), 37);
  assert.equal(floorsFor(46), 4);
  assert.equal(floorsFor(47), 3);
  assert.equal(floorsFor(60), 3);
  assert.equal(floorsFor(100), 3);
  assert.equal(floorsFor(null), 0);
  assert.equal(floorsFor(undefined), 0);
  assert.equal(floorsFor(0) * FLOOR_METRES, MAX_ANSWER_METRES);
});
test('judge returns the full result', () => {
  assert.deepEqual(judge(prompt('a'), ' golf '), {
    promptId: 'a', typed: 'golf', answer: 'Golf', share: 7, rank: 'express', floors: 43, metres: 172,
  });
  assert.deepEqual(judge(prompt('a'), 'quidditch'), {
    promptId: 'a', typed: 'quidditch', answer: null, share: null, rank: 'street', floors: 0, metres: 0,
  });
  assert.equal(judge(prompt('a'), '   ').typed, '');
  assert.equal(judge(prompt('a'), null).typed, '');
  assert.equal(judge(prompt('a'), 'x'.repeat(500)).typed.length, 60);
});
test('a round of seven adds up height and finishes', () => {
  const r = createRound(seven());
  assert.equal(r.index, 0);
  assert.equal(r.height, 0);
  assert.equal(r.maxHeight, 1372);
  assert.equal(r.current().id, 'a');
  r.submit('football'); r.submit('tennis'); r.submit('golf'); r.submit('wrestling');
  assert.equal(r.height, M.football + M.tennis + M.golf + M.wrestling);
  assert.equal(r.index, 4);
  assert.equal(r.done, false);
  r.submit(''); r.submit('nope'); const last = r.submit('Football');
  assert.equal(last.metres, 20);
  assert.equal(r.done, true);
  assert.equal(r.current(), null);
  assert.equal(r.height, 516);
  assert.equal(r.results.length, 7);
  assert.throws(() => r.submit('golf'), /finished/);
});
test('maxHeight follows the number of prompts', () => {
  assert.equal(createRound(seven().slice(0, 3)).maxHeight, 588);
});
test('restoring carries on from saved results', () => {
  const first = createRound(seven());
  first.submit('golf'); first.submit('tennis');
  const saved = JSON.parse(JSON.stringify({ results: first.results, shown: 2 }));
  const r = createRound(seven(), saved);
  assert.equal(r.index, 2);
  assert.equal(r.height, M.golf + M.tennis);
  assert.equal(r.current().id, 'c');
  assert.deepEqual(r.results, first.results);
});
test('restoring forfeits a prompt that was shown but not answered', () => {
  const first = createRound(seven());
  first.submit('golf');
  const r = createRound(seven(), { results: first.results, shown: 2 });
  assert.equal(r.results.length, 2);
  assert.deepEqual(r.results[1], {
    promptId: 'b', typed: '', answer: null, share: null, rank: 'street', floors: 0, metres: 0,
  });
  assert.equal(r.index, 2);
  assert.equal(r.height, 172);
});
test('restoring forfeits at most one prompt, and never past the end', () => {
  const first = createRound(seven());
  first.submit('golf');
  assert.equal(createRound(seven(), { results: first.results, shown: 99 }).results.length, 2);
  assert.equal(createRound(seven(), { results: first.results }).results.length, 1);
  const full = createRound(seven());
  for (let i = 0; i < 7; i++) full.submit('golf');
  const again = createRound(seven(), { results: full.results, shown: 99 });
  assert.equal(again.results.length, 7);
  assert.equal(again.done, true);
});
test('restoring ignores saved results that do not fit these prompts', () => {
  const fresh = (saved) => createRound(seven(), saved).results.length;
  assert.equal(fresh({ results: [{ promptId: 'zzz', rank: 'helipad', metres: 196 }], shown: 1 }), 0);
  assert.equal(fresh({ results: 'junk', shown: 99 }), 0);
  assert.equal(fresh({ results: [null], shown: 1 }), 0);
  assert.equal(fresh('junk'), 0);
  assert.equal(fresh(null), 0);
  // Too many results for the round.
  const eight = [...seven(), prompt('h')].map((p) => judge(p, 'golf'));
  assert.equal(fresh({ results: eight, shown: 8 }), 0);
  // Saved by the old windmill game: has a tier but no rank.
  const old = { promptId: 'a', typed: 'golf', answer: 'Golf', share: 7, tier: 'gale', points: 70 };
  assert.equal(fresh({ results: [old], shown: 1 }), 0);
  // A rank that is not in the table, or a name every object has.
  assert.equal(fresh({ results: [{ ...judge(prompt('a'), 'golf'), rank: 'penthouse' }], shown: 1 }), 0);
  assert.equal(fresh({ results: [{ ...judge(prompt('a'), 'golf'), rank: 'constructor' }], shown: 1 }), 0);
  // Metres that would break the height.
  assert.equal(fresh({ results: [{ ...judge(prompt('a'), 'golf'), metres: 'lots' }], shown: 1 }), 0);
});
test('createRound does not change what it is given', () => {
  const first = createRound(seven());
  first.submit('golf');
  const results = Object.freeze(first.results.map((r) => Object.freeze({ ...r })));
  const saved = Object.freeze({ results, shown: 2 });
  const prompts = Object.freeze(seven());
  const r = createRound(prompts, saved);
  r.submit('tennis');
  assert.equal(r.results.length, 3);
  assert.equal(results.length, 1);
});
test('share text is exact and spoiler-free', () => {
  const r = createRound(seven());
  ['football', 'tennis', 'golf', 'wrestling', '', 'x', 'golf'].forEach((t) => r.submit(t));
  const frozen = Object.freeze(r.results.map((x) => Object.freeze({ ...x })));
  assert.equal(
    shareText(12, frozen, 'Night Ninja'),
    'Windfall climb 12: 668 m of 1,372 m\n🟦🟨🟧🟥⬜⬜🟧\nClimbed as Night Ninja',
  );
  const perfect = Array.from({ length: 7 }, () => ({ rank: 'helipad', metres: 196 }));
  assert.equal(
    shareText(3, perfect, 'Rookie'),
    'Windfall climb 3: 1,372 m of 1,372 m\n🟥🟥🟥🟥🟥🟥🟥\nClimbed as Rookie',
  );
});

test('a server verdict becomes a result without the prompt knowing its answers', async () => {
  const { resultFrom, createRound: make } = await import('../src/round.js');
  const prompt = { id: 'p', prompt: 'Name a thing' };
  assert.deepEqual(resultFrom(prompt, '  golf ', { answer: 'Golf', share: 2 }), {
    promptId: 'p', typed: 'golf', answer: 'Golf', share: 2, rank: 'helipad', floors: 48, metres: 192,
  });
  assert.equal(resultFrom(prompt, 'zzz', null).metres, 0);
  assert.equal(resultFrom(prompt, 'zzz', { answer: null, share: null }).rank, 'street');
  assert.equal(resultFrom(prompt, 'x', { answer: 'X', share: 'lots' }).metres, 0);
  const round = make([prompt]);
  assert.equal(round.submit('golf', { answer: 'Golf', share: 2 }).metres, 192);
  assert.equal(round.height, 192);
  assert.equal(make([prompt]).submit('golf', null).metres, 0);
  assert.equal(make([prompt]).submit('golf').metres, 0); // no answers in the browser: never a match
});
