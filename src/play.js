// Talks to the game's server, which holds the answers. The browser never has the list:
// it sends what was typed and is told whether it matched and how rare it is.
// For signed-in players the server also records each answer and works out the day's height.
import { BASE, KEY, accessToken, currentAccount } from './account.js';

const WAIT_MS = 8000;

async function ask(body) {
  const token = await accessToken();
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const response = await fetch(`${BASE}/functions/v1/play`, {
      method: 'POST',
      signal: stop.signal,
      headers: {
        apikey: KEY, 'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await response.json(); } catch { /* empty reply */ }
    return { ok: response.ok, status: response.status, data, signedIn: Boolean(token) };
  } catch {
    return { ok: false, status: 0, data: null, signedIn: Boolean(token) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks whether `typed` is an answer to a prompt of the day.
 * @param {{day: string, promptId: string, typed: string, final?: boolean, name?: string, log?: boolean}} guess
 *   `final` closes the prompt even without a match (the clock ran out).
 * @returns {Promise<{answer: string|null, share: number|null}|null>} null when the server could not be reached
 */
export async function askJudge({ day, promptId, typed, final = false, name = '', log = true }) {
  const reply = await ask({ action: 'judge', day, promptId, typed, final, name, log });
  if (!reply.ok || !reply.data) return null;
  return { answer: reply.data.answer ?? null, share: reply.data.share ?? null };
}

/**
 * Puts the signed-in account's day on the rankings. The server adds up what it recorded.
 * @returns {Promise<{state: 'saved'|'already'|'signed-out'|'failed', metres?: number}>}
 */
export async function finishDay(day) {
  const reply = await ask({ action: 'finish', day });
  if (reply.ok && reply.data?.state) return { state: reply.data.state, metres: reply.data.metres };
  if (reply.status === 401 || (!reply.signedIn && !currentAccount())) return { state: 'signed-out' };
  return { state: 'failed' };
}

/** Sends the end-of-round survey. @returns {Promise<boolean>} whether it was stored */
export async function sendSurvey(day, common, name) {
  const reply = await ask({ action: 'survey', day, common, name });
  return reply.ok;
}
