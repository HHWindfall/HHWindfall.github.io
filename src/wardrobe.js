// The player's profile and costumes: metres banked, what is owned, what is being worn.
// Pure: every function returns a new profile and never changes the one it is given.
import { formatMetres } from './climb.js';

// `cost` is bank metres for career costumes, the single-climb height needed for feat costumes.
export const COSTUMES = [
  { id: 'rookie', name: 'Rookie', kind: 'starter', cost: 0, blurb: 'Day one on the tower.' },
  { id: 'washer', name: 'Window Washer', kind: 'career', cost: 400, blurb: 'Bucket, squeegee, no fear.' },
  { id: 'builder', name: 'Hard Hat', kind: 'career', cost: 1200, blurb: 'Lunch on a girder.' },
  { id: 'ninja', name: 'Night Ninja', kind: 'career', cost: 2500, blurb: 'Nobody saw you climb.' },
  { id: 'astronaut', name: 'Astronaut', kind: 'career', cost: 5000, blurb: 'Dressed for where this is going.' },
  { id: 'golden', name: 'Golden Climber', kind: 'career', cost: 10000, blurb: 'Ten kilometres of climbing.' },
  { id: 'goat', name: 'Mountain Goat', kind: 'feat', cost: 450, blurb: 'Higher than the Empire State.' },
  { id: 'hero', name: 'Caped Hero', kind: 'feat', cost: 650, blurb: 'Up past Shanghai Tower.' },
  { id: 'jetpack', name: 'Jetpack Pilot', kind: 'feat', cost: 850, blurb: 'Over the top of Burj Khalifa.' },
  { id: 'dragon', name: 'Sky Dragon', kind: 'feat', cost: 1050, blurb: 'More than a kilometre in one go.' },
];

const STARTER = 'rookie';

export function costumeById(id) {
  return COSTUMES.find((c) => c.id === id);
}

export function newProfile() {
  return { bank: 0, lifetime: 0, best: 0, climbs: 0, owned: [STARTER], wearing: STARTER, credited: null };
}

/** A whole number of zero or more, or 0 for anything else. */
const count = (value) =>
  (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);

/** A valid profile from anything: whatever was saved, hand-edited or missing. */
export function cleanProfile(raw) {
  const from = raw && typeof raw === 'object' ? raw : {};
  const had = Array.isArray(from.owned) ? from.owned : [];
  // Known costumes only, each once, in shop order, and always the starter.
  const owned = COSTUMES.filter((c) => c.id === STARTER || had.includes(c.id)).map((c) => c.id);
  return {
    bank: count(from.bank),
    lifetime: count(from.lifetime),
    best: count(from.best),
    climbs: count(from.climbs),
    owned,
    wearing: owned.includes(from.wearing) ? from.wearing : STARTER,
    credited: typeof from.credited === 'string' ? from.credited : null,
  };
}

/** Pay a finished round in. A day that was already paid returns the same profile untouched. */
export function creditClimb(profile, dayKey, metres) {
  // Days only move forward: an earlier or equal day was already paid (or the clock was changed).
  if (profile.credited && dayKey <= profile.credited) return profile;
  const climbed = count(metres);
  return {
    ...profile,
    owned: [...profile.owned],
    bank: profile.bank + climbed,
    lifetime: profile.lifetime + climbed,
    best: Math.max(profile.best, climbed),
    climbs: profile.climbs + 1,
    credited: dayKey,
  };
}

function withinReach(profile, costume) {
  if (costume.kind === 'career') return profile.bank >= costume.cost;
  if (costume.kind === 'feat') return profile.best >= costume.cost;
  return true; // the starter is free
}

/** @returns {'wearing'|'owned'|'available'|'locked'} unknown ids are 'locked' */
export function statusOf(profile, id) {
  const costume = costumeById(id);
  if (!costume) return 'locked';
  if (profile.wearing === id) return 'wearing';
  if (profile.owned.includes(id)) return 'owned';
  return withinReach(profile, costume) ? 'available' : 'locked';
}

function mustExist(id) {
  const costume = costumeById(id);
  if (!costume) throw new Error('There is no costume called that.');
  return costume;
}

/** Buy a career costume with bank metres, or claim a feat costume for free. */
export function getCostume(profile, id) {
  const costume = mustExist(id);
  if (profile.owned.includes(id)) throw new Error(`You already own ${costume.name}.`);
  if (!withinReach(profile, costume)) {
    throw new Error(costume.kind === 'feat'
      ? `${costume.name} needs ${formatMetres(costume.cost)} in one climb.`
      : `${costume.name} costs ${formatMetres(costume.cost)} and you have ${formatMetres(profile.bank)}.`);
  }
  const spent = costume.kind === 'career' ? costume.cost : 0;
  return { ...profile, bank: profile.bank - spent, owned: [...profile.owned, id] };
}

/** Put on a costume that is already owned. */
export function wear(profile, id) {
  const costume = mustExist(id);
  if (!profile.owned.includes(id)) throw new Error(`You do not own ${costume.name} yet.`);
  return { ...profile, owned: [...profile.owned], wearing: id };
}
