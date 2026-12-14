// Rankings accounts: a username and password, kept by the game's database (Supabase Auth).
// No email is involved. Each username maps to a made-up address that is never sent to.
// The key below is the public one: it can read the rankings and nothing private.
export const BASE = 'https://rlmfgxmyfsxcquutdssn.supabase.co';
export const KEY = 'sb_publishable_anmV2P7f1o0D4puUToDfAA_kcbzQqBa';
const STORE = 'windfall:account:v1';
const MADE = 'windfall:made:v1'; // the date an account was last made on this device
export const MAX_USERNAME = 16;
export const MIN_PASSWORD = 8;
export const BOARD_SIZE = 50;

/** What is wrong with a username, in words for the player. Empty when it is fine. Pure. */
export function usernameProblem(username) {
  const name = String(username ?? '').trim();
  if (name.length < 3) return 'Usernames need at least 3 characters.';
  if (name.length > MAX_USERNAME) return `Usernames can be at most ${MAX_USERNAME} characters.`;
  if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Use only letters, numbers and underscores.';
  return '';
}

/** What is wrong with a new password. Empty when it is fine. Pure. */
export function passwordProblem(password) {
  const text = String(password ?? '');
  if (text.length < MIN_PASSWORD) return `Passwords need at least ${MIN_PASSWORD} characters.`;
  if (text.length > 72) return 'Passwords can be at most 72 characters.';
  return '';
}

/** The made-up address an account is stored under. Pure. */
export const addressFor = (username) => `${String(username).trim().toLowerCase()}@players.windfall.invalid`;

/**
 * Turns the database's rows into the board. Equal heights share a place. Pure.
 * @param {{user_id: string, metres: number, players?: {username?: string}}[]} rows best first
 * @param {string} [myId]
 */
export function boardRows(rows, myId) {
  let place = 0;
  let last = null;
  return rows.map((row, i) => {
    if (row.metres !== last) { place = i + 1; last = row.metres; }
    return {
      place, metres: row.metres, username: row.players?.username ?? 'Unknown', me: !!myId && row.user_id === myId,
    };
  });
}

// ── saved sign-in ──
let memory = null; // used where the browser will not store anything

function load() {
  if (memory) return memory;
  try {
    const value = JSON.parse(localStorage.getItem(STORE));
    if (value && typeof value.access === 'string' && typeof value.userId === 'string') memory = value;
  } catch { /* no saved sign-in */ }
  return memory;
}
function keep(session) {
  memory = session;
  try {
    if (session) localStorage.setItem(STORE, JSON.stringify(session));
    else localStorage.removeItem(STORE);
  } catch { /* storage unavailable: stays signed in until the page closes */ }
}

/** Who is signed in on this device, or null. */
export function currentAccount() {
  const session = load();
  return session ? { userId: session.userId, username: session.username } : null;
}

export function signOut() { keep(null); }

async function call(path, { method = 'GET', body, token, prefer } = {}) {
  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        apikey: KEY,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await response.json(); } catch { /* empty reply */ }
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

function sessionFrom(data, username) {
  return {
    userId: data.user.id, username, access: data.access_token, refresh: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
}

/** A token that is still good, refreshing it when it is about to run out. Null when signed out. */
export async function accessToken() {
  const session = load();
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.access;
  const reply = await call('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', body: { refresh_token: session.refresh },
  });
  if (reply.ok && reply.data?.access_token) {
    keep(sessionFrom(reply.data, session.username));
    return reply.data.access_token;
  }
  if (reply.status === 400 || reply.status === 401) keep(null); // the sign-in ended; a dropped connection keeps it
  return null;
}

const OFFLINE = 'Could not reach the rankings. Check your connection and try again.';

/**
 * Signs in. Resolves to { account } or { error } with words for the player.
 */
export async function signIn(username, password) {
  const name = String(username ?? '').trim();
  if (usernameProblem(name) || !password) return { error: 'That username and password do not match.' };
  const reply = await call('/auth/v1/token?grant_type=password', {
    method: 'POST', body: { email: addressFor(name), password },
  });
  if (reply.status === 0) return { error: OFFLINE };
  if (reply.status === 429) return { error: 'Too many tries. Wait a minute and try again.' };
  if (!reply.ok || !reply.data?.access_token) return { error: 'That username and password do not match.' };
  // Use the spelling the account was made with, not what was just typed.
  const who = await call(`/rest/v1/players?select=username&user_id=eq.${reply.data.user.id}`);
  keep(sessionFrom(reply.data, who.data?.[0]?.username ?? name));
  return { account: currentAccount() };
}

const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Whether this device may make an account today: one new account per device per day. Pure. */
export function mayMakeAccount(lastMadeDay, today = localDay()) {
  return lastMadeDay !== today;
}

function lastMade() {
  try { return localStorage.getItem(MADE); } catch { return null; }
}

/** Makes an account, then signs in. Resolves to { account } or { error }. */
export async function createAccount(username, password) {
  const name = String(username ?? '').trim();
  const problem = usernameProblem(name) || passwordProblem(password);
  if (problem) return { error: problem };
  if (!mayMakeAccount(lastMade())) {
    return { error: 'An account was already made on this device today. Sign in to it, or try again tomorrow.' };
  }
  const reply = await call('/functions/v1/signup', { method: 'POST', body: { username: name, password } });
  if (reply.status === 0) return { error: OFFLINE };
  if (reply.status === 409) return { error: 'That username is taken. Pick another, or sign in if it is yours.' };
  if (reply.data?.error === 'blocked_username') return { error: 'That username is not allowed. Pick another.' };
  if (reply.status === 429) return { error: 'Too many new accounts from this network right now. Try again later.' };
  if (!reply.ok) return { error: 'The account could not be made. Try again in a minute.' };
  try { localStorage.setItem(MADE, localDay()); } catch { /* no storage: the limit cannot be kept here */ }
  return signIn(name, password);
}

/** The signed-in account's height for a day: a number, null for none yet, undefined when unknown. */
export async function myScore(dayKey) {
  const account = currentAccount();
  if (!account) return undefined;
  const reply = await call(`/rest/v1/scores?select=metres&day=eq.${dayKey}&user_id=eq.${account.userId}`);
  if (!reply.ok || !Array.isArray(reply.data)) return undefined;
  return reply.data[0]?.metres ?? null;
}

/** A day's board, best first. Null when it could not be loaded. */
export async function rankings(dayKey) {
  const reply = await call(
    `/rest/v1/scores?select=user_id,metres,players(username)&day=eq.${dayKey}&order=metres.desc,created_at.asc&limit=${BOARD_SIZE}`,
  );
  if (!reply.ok || !Array.isArray(reply.data)) return null;
  return boardRows(reply.data, currentAccount()?.userId);
}
