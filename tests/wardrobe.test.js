import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COSTUMES, costumeById, newProfile, cleanProfile, creditClimb, statusOf, getCostume, wear,
} from '../src/wardrobe.js';
import { loadDay, saveDay, loadProfile, saveProfile } from '../src/storage.js';

/** A profile that throws if anything tries to change it. */
const frozen = (changes = {}) => {
  const p = { ...newProfile(), ...changes };
  Object.freeze(p.owned);
  return Object.freeze(p);
};

test('the costume list, in order', () => {
  assert.deepEqual(
    COSTUMES.map((c) => [c.id, c.name, c.kind, c.cost]),
    [
      ['rookie', 'Rookie', 'starter', 0],
      ['washer', 'Window Washer', 'career', 400],
      ['builder', 'Hard Hat', 'career', 1200],
      ['ninja', 'Night Ninja', 'career', 2500],
      ['astronaut', 'Astronaut', 'career', 5000],
      ['golden', 'Golden Climber', 'career', 10000],
      ['goat', 'Mountain Goat', 'feat', 450],
      ['hero', 'Caped Hero', 'feat', 650],
      ['jetpack', 'Jetpack Pilot', 'feat', 850],
      ['dragon', 'Sky Dragon', 'feat', 1050],
    ],
  );
  for (const c of COSTUMES) {
    assert.equal(typeof c.blurb, 'string');
    assert.ok(c.blurb.length > 0 && c.blurb.length <= 60, c.id);
  }
});
test('costumeById', () => {
  assert.equal(costumeById('ninja').name, 'Night Ninja');
  assert.equal(costumeById('nope'), undefined);
  assert.equal(costumeById('constructor'), undefined);
});
test('newProfile is the starting profile, fresh each time', () => {
  assert.deepEqual(newProfile(), {
    bank: 0, lifetime: 0, best: 0, climbs: 0, owned: ['rookie'], wearing: 'rookie', credited: null,
  });
  assert.notEqual(newProfile().owned, newProfile().owned);
});

test('cleanProfile makes a new profile from nothing or rubbish', () => {
  for (const raw of [null, undefined, 'junk', 42, [], {}, true]) {
    assert.deepEqual(cleanProfile(raw), newProfile());
  }
});
test('cleanProfile keeps a good profile as it is', () => {
  const good = {
    bank: 300, lifetime: 2800, best: 700, climbs: 6,
    owned: ['rookie', 'washer', 'hero'], wearing: 'hero', credited: '2026-12-13',
  };
  assert.deepEqual(cleanProfile(good), good);
  assert.notEqual(cleanProfile(good), good);
  assert.notEqual(cleanProfile(good).owned, good.owned);
});
test('cleanProfile replaces bad numbers', () => {
  const p = cleanProfile({ bank: -5, lifetime: 'lots', best: NaN, climbs: Infinity, credited: 7 });
  assert.deepEqual(p, newProfile());
  assert.equal(cleanProfile({ bank: 12.7 }).bank, 12);
  assert.equal(cleanProfile({ bank: '400' }).bank, 0);
});
test('cleanProfile drops unknown ids, keeps rookie, and only wears what is owned', () => {
  assert.deepEqual(cleanProfile({ owned: ['ninja', 'wizard', 7, null, 'ninja'] }).owned, ['rookie', 'ninja']);
  assert.deepEqual(cleanProfile({ owned: 'ninja' }).owned, ['rookie']);
  assert.equal(cleanProfile({ owned: ['rookie'], wearing: 'ninja' }).wearing, 'rookie');
  assert.equal(cleanProfile({ owned: ['ninja'], wearing: 'wizard' }).wearing, 'rookie');
  assert.equal(cleanProfile({ owned: ['ninja'], wearing: 'ninja' }).wearing, 'ninja');
});
test('cleanProfile does not change what it is given', () => {
  const raw = frozen({ owned: ['wizard', 'ninja'], wearing: 'wizard', bank: -1 });
  assert.deepEqual(cleanProfile(raw).owned, ['rookie', 'ninja']);
  assert.deepEqual(raw.owned, ['wizard', 'ninja']);
});

test('creditClimb pays a round in', () => {
  const start = frozen();
  const p = creditClimb(start, '2026-12-13', 612);
  assert.deepEqual(p, {
    bank: 612, lifetime: 612, best: 612, climbs: 1, owned: ['rookie'], wearing: 'rookie', credited: '2026-12-13',
  });
  assert.notEqual(p, start);
  assert.notEqual(p.owned, start.owned);
  assert.deepEqual(start, newProfile());
});
test('creditClimb pays once per day', () => {
  const once = creditClimb(newProfile(), '2026-12-13', 612);
  assert.equal(creditClimb(once, '2026-12-13', 612), once);
  assert.equal(creditClimb(once, '2026-12-13', 9999), once);
  const next = creditClimb(Object.freeze(once), '2026-12-14', 200);
  assert.equal(next.bank, 812);
  assert.equal(next.lifetime, 812);
  assert.equal(next.best, 612);
  assert.equal(next.climbs, 2);
  assert.equal(next.credited, '2026-12-14');
});
test('creditClimb counts a round of zero, and treats bad metres as zero', () => {
  const p = creditClimb(newProfile(), 'd1', 0);
  assert.deepEqual([p.bank, p.best, p.climbs, p.credited], [0, 0, 1, 'd1']);
  assert.equal(creditClimb(newProfile(), 'd1', -50).bank, 0);
  assert.equal(creditClimb(newProfile(), 'd1', NaN).lifetime, 0);
});

test('statusOf', () => {
  const p = frozen({ bank: 400, best: 650, owned: ['rookie', 'builder'], wearing: 'builder' });
  assert.equal(statusOf(p, 'builder'), 'wearing');
  assert.equal(statusOf(p, 'rookie'), 'owned');
  assert.equal(statusOf(p, 'washer'), 'available'); // bank exactly the cost
  assert.equal(statusOf(p, 'ninja'), 'locked');
  assert.equal(statusOf(p, 'goat'), 'available');
  assert.equal(statusOf(p, 'hero'), 'available'); // best exactly the mark
  assert.equal(statusOf(p, 'jetpack'), 'locked');
  assert.equal(statusOf(p, 'wizard'), 'locked');
  // A big bank does not unlock a feat, and a big best does not buy a career costume.
  assert.equal(statusOf(frozen({ bank: 99999 }), 'goat'), 'locked');
  assert.equal(statusOf(frozen({ best: 1372 }), 'washer'), 'locked');
});

test('buying a career costume spends the bank', () => {
  const start = frozen({ bank: 3000, lifetime: 5000, best: 400 });
  const p = getCostume(start, 'ninja');
  assert.equal(p.bank, 500);
  assert.equal(p.lifetime, 5000);
  assert.equal(p.best, 400);
  assert.deepEqual(p.owned, ['rookie', 'ninja']);
  assert.equal(p.wearing, 'rookie');
  assert.equal(start.bank, 3000);
  assert.deepEqual(start.owned, ['rookie']);
  assert.equal(statusOf(p, 'ninja'), 'owned');
});
test('claiming a feat costume is free but needs the height', () => {
  const start = frozen({ bank: 100, best: 650 });
  const p = getCostume(start, 'hero');
  assert.equal(p.bank, 100);
  assert.deepEqual(p.owned, ['rookie', 'hero']);
  assert.throws(() => getCostume(frozen({ bank: 99999, best: 649 }), 'hero'), /650 m/);
});
test('getCostume refuses with a plain message', () => {
  assert.throws(() => getCostume(frozen({ bank: 399 }), 'washer'), (e) => {
    assert.ok(e instanceof Error);
    assert.match(e.message, /400 m/);
    return true;
  });
  assert.throws(() => getCostume(frozen({ bank: 9999, owned: ['rookie', 'washer'] }), 'washer'), /already/);
  assert.throws(() => getCostume(frozen(), 'rookie'), /already/);
  assert.throws(() => getCostume(frozen({ bank: 9999 }), 'wizard'), /no costume/i);
});

test('wear', () => {
  const start = frozen({ owned: ['rookie', 'ninja'] });
  const p = wear(start, 'ninja');
  assert.equal(p.wearing, 'ninja');
  assert.equal(start.wearing, 'rookie');
  assert.notEqual(p.owned, start.owned);
  assert.equal(wear(p, 'rookie').wearing, 'rookie');
  assert.throws(() => wear(start, 'golden'), /do not own/);
  assert.throws(() => wear(start, 'wizard'), /no costume/i);
});

// storage.js is the only module that touches localStorage, so it is tried here with a stand-in.
function withStorage(store, fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  try { fn(); } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
}
const fakeStorage = () => {
  const items = new Map();
  return {
    items,
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => { items.set(k, String(v)); },
  };
};
const brokenStorage = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};

test('storage remembers the day under its own key', () => {
  const store = fakeStorage();
  withStorage(store, () => {
    assert.equal(loadDay('d1'), null);
    saveDay('d1', { results: [{ promptId: 'a' }], shown: 2 });
    assert.deepEqual([...store.items.keys()], ['windfall:day:v2']);
    assert.deepEqual(loadDay('d1'), { results: [{ promptId: 'a' }], shown: 2 });
    assert.equal(loadDay('d2'), null);
  });
});
test('storage remembers the profile, cleaned on the way out', () => {
  const store = fakeStorage();
  withStorage(store, () => {
    assert.deepEqual(loadProfile(), newProfile());
    const p = creditClimb(newProfile(), 'd1', 612);
    saveProfile(p);
    assert.ok(store.items.has('windfall:profile:v1'));
    assert.deepEqual(loadProfile(), p);
    store.items.set('windfall:profile:v1', '{"bank":-4,"owned":["wizard"],"wearing":"wizard"}');
    assert.deepEqual(loadProfile(), newProfile());
    store.items.set('windfall:profile:v1', 'not json');
    assert.deepEqual(loadProfile(), newProfile());
  });
});
test('storage never throws when the browser blocks it', () => {
  withStorage(brokenStorage, () => {
    assert.equal(loadDay('d1'), null);
    assert.doesNotThrow(() => saveDay('d1', { results: [], shown: 0 }));
    assert.deepEqual(loadProfile(), newProfile());
    assert.doesNotThrow(() => saveProfile(newProfile()));
  });
  withStorage(undefined, () => {
    assert.equal(loadDay('d1'), null);
    assert.deepEqual(loadProfile(), newProfile());
    assert.doesNotThrow(() => saveProfile(newProfile()));
  });
});

test('a day earlier than the last paid day is not paid again', () => {
  const paid = creditClimb(newProfile(), '2026-12-14', 500);
  assert.equal(creditClimb(paid, '2026-12-13', 500), paid);
  assert.equal(creditClimb(paid, '2026-12-15', 100).bank, 600);
});
