// Remembers today's progress and the player's profile in the browser.
// The only module that touches localStorage. Never throws: when storage is unavailable
// (private mode, blocked, full) the game still plays, it just won't be remembered.
import { cleanProfile } from './wardrobe.js';

const DAY_KEY = 'windfall:day:v2';
const PROFILE_KEY = 'windfall:profile:v1';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: see the note at the top.
  }
}

/** @returns {{results: object[], shown: number} | null} saved progress for this day, if any */
export function loadDay(dayKey) {
  const saved = read(DAY_KEY);
  return saved && saved.dayKey === dayKey ? { results: saved.results, shown: saved.shown } : null;
}

export function saveDay(dayKey, { results, shown }) {
  write(DAY_KEY, { dayKey, results, shown });
}

/** @returns the saved profile, made valid; a new profile when nothing usable is saved */
export function loadProfile() {
  return cleanProfile(read(PROFILE_KEY));
}

export function saveProfile(profile) {
  write(PROFILE_KEY, profile);
}

const NAME_KEY = 'windfall:name:v1';
export const MAX_NAME = 20;

/** The name the player typed on first opening the game, or '' if they have not yet. Kept on this device only. */
export function loadName() {
  const name = read(NAME_KEY);
  return typeof name === 'string' ? name.trim().slice(0, MAX_NAME) : '';
}

export function saveName(name) {
  write(NAME_KEY, String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME));
}
