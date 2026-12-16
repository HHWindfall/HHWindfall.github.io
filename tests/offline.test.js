import test from 'node:test';
import assert from 'node:assert/strict';
import { isOffline, localDay, REOPENS } from '../src/offline.js';

test('the game is closed before January 6 and open from that day on', () => {
  assert.equal(REOPENS, '2027-01-06');
  assert.equal(isOffline('2026-12-15'), true);
  assert.equal(isOffline('2027-01-05'), true);
  assert.equal(isOffline('2027-01-06'), false);
  assert.equal(isOffline('2027-02-01'), false);
  assert.equal(localDay(new Date(2027, 0, 6, 0, 5)), '2027-01-06');
});
