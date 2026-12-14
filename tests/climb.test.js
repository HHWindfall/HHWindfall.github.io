import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MILESTONES, milestonesAt, formatMetres } from '../src/climb.js';

test('the milestone list, lowest first', () => {
  assert.deepEqual(MILESTONES, [
    { metres: 6, name: 'a giraffe' },
    { metres: 25, name: "the arcade gorilla's girders" },
    { metres: 93, name: 'the Statue of Liberty' },
    { metres: 203, name: 'BOK Tower, Tulsa' },
    { metres: 330, name: 'the Eiffel Tower' },
    { metres: 443, name: 'the Empire State Building' },
    { metres: 508, name: 'Taipei 101' },
    { metres: 632, name: 'Shanghai Tower' },
    { metres: 828, name: 'Burj Khalifa' },
    { metres: 979, name: 'Angel Falls' },
    { metres: 1000, name: 'one kilometre' },
    { metres: 1372, name: 'the roof' },
  ]);
});
test('at street level nothing is passed and the giraffe is next', () => {
  assert.deepEqual(milestonesAt(0), { passed: null, next: MILESTONES[0] });
  assert.deepEqual(milestonesAt(5), { passed: null, next: MILESTONES[0] });
});
test('landing exactly on a milestone counts as passing it', () => {
  assert.deepEqual(milestonesAt(6), { passed: MILESTONES[0], next: MILESTONES[1] });
  assert.deepEqual(milestonesAt(330), { passed: MILESTONES[4], next: MILESTONES[5] });
});
test('between two milestones', () => {
  const { passed, next } = milestonesAt(612);
  assert.equal(passed.name, 'Taipei 101');
  assert.equal(next.name, 'Shanghai Tower');
  assert.equal(milestonesAt(999).passed.name, 'Angel Falls');
  assert.equal(milestonesAt(999).next.name, 'one kilometre');
});
test('the roof and above have nothing next', () => {
  assert.deepEqual(milestonesAt(1372), { passed: MILESTONES[11], next: null });
  assert.deepEqual(milestonesAt(5000), { passed: MILESTONES[11], next: null });
});
test('formatMetres puts commas in the thousands', () => {
  assert.equal(formatMetres(0), '0 m');
  assert.equal(formatMetres(12), '12 m');
  assert.equal(formatMetres(999), '999 m');
  assert.equal(formatMetres(1000), '1,000 m');
  assert.equal(formatMetres(1372), '1,372 m');
  assert.equal(formatMetres(10000), '10,000 m');
  assert.equal(formatMetres(1234567), '1,234,567 m');
});
