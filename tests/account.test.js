import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usernameProblem, passwordProblem, addressFor, boardRows, currentAccount } from '../src/account.js';

test('usernames: 3 to 16 letters, numbers or underscores', () => {
  assert.equal(usernameProblem('sam_lee7'), '');
  assert.equal(usernameProblem('  abc  '), '');
  assert.match(usernameProblem('ab'), /at least 3/);
  assert.match(usernameProblem('a'.repeat(17)), /at most 16/);
  assert.match(usernameProblem('sam lee'), /letters, numbers/);
  assert.match(usernameProblem('<b>hi</b>'), /letters, numbers/);
  assert.match(usernameProblem(null), /at least 3/);
});

test('passwords: 8 to 72 characters', () => {
  assert.equal(passwordProblem('12345678'), '');
  assert.match(passwordProblem('1234567'), /at least 8/);
  assert.match(passwordProblem('x'.repeat(73)), /at most 72/);
});

test('a username maps to one address whatever its capitals', () => {
  assert.equal(addressFor(' SamLee '), 'samlee@players.windfall.invalid');
  assert.equal(addressFor('samlee'), addressFor('SAMLEE'));
});

test('the board gives equal heights the same place and marks the player', () => {
  const rows = boardRows([
    { user_id: 'a', metres: 900, players: { username: 'Ana' } },
    { user_id: 'b', metres: 700, players: { username: 'Ben' } },
    { user_id: 'c', metres: 700, players: { username: 'Cy' } },
    { user_id: 'd', metres: 400, players: null },
  ], 'c');
  assert.deepEqual(rows.map((r) => r.place), [1, 2, 2, 4]);
  assert.deepEqual(rows.map((r) => r.me), [false, false, true, false]);
  assert.equal(rows[3].username, 'Unknown');
  assert.deepEqual(boardRows([], 'c'), []);
});

test('nobody is signed in where nothing is stored', () => {
  assert.equal(currentAccount(), null);
});

test('one new account per device per day', async () => {
  const { mayMakeAccount } = await import('../src/account.js');
  assert.equal(mayMakeAccount(null, '2026-12-14'), true);
  assert.equal(mayMakeAccount('2026-12-13', '2026-12-14'), true);
  assert.equal(mayMakeAccount('2026-12-14', '2026-12-14'), false);
});
