// One round of Windfall: judges typed answers and keeps the running height of the climb.
// Pure: no clock, no screen, no storage.
import { matchAnswer } from './matcher.js';
import { formatMetres } from './climb.js';

export const FLOOR_METRES = 4;
export const MAX_ANSWER_METRES = 196; // 49 floors, the most one answer can climb
export const MAX_TYPED = 60;

const MIN_FLOORS = 3;
const MAX_FLOORS = MAX_ANSWER_METRES / FLOOR_METRES;

export const RANKS = {
  helipad: { key: 'helipad', name: 'Helipad', symbol: '🟥', remark: 'Almost nobody says this.' },
  express: { key: 'express', name: 'Express lift', symbol: '🟧', remark: 'Not many think of this.' },
  lift: { key: 'lift', name: 'Lift', symbol: '🟨', remark: 'Plenty of people say this.' },
  stairs: { key: 'stairs', name: 'Stairs', symbol: '🟦', remark: 'The answer everyone says.' },
  street: { key: 'street', name: 'Street level', symbol: '⬜', remark: 'Not one of the answers.' },
};

/** The rank for an answer's estimated share of students. null means no match. */
export function rankFor(share) {
  if (share == null) return RANKS.street;
  if (share < 5) return RANKS.helipad;
  if (share < 15) return RANKS.express;
  if (share < 30) return RANKS.lift;
  return RANKS.stairs;
}

/** How many floors an answer climbs: rarer answers climb more. null (no match) climbs none. */
export function floorsFor(share) {
  if (share == null) return 0;
  return Math.min(MAX_FLOORS, Math.max(MIN_FLOORS, Math.round(50 - share)));
}

/** Judge one typed answer against one prompt. */
export function judge(prompt, typed) {
  const text = String(typed ?? '').trim().slice(0, MAX_TYPED);
  const match = matchAnswer(text, prompt.answers ?? []);
  return resultFrom(prompt, text, match ? { answer: match.answer, share: match.share } : null);
}

/**
 * Builds a result from a verdict. In the browser the verdict comes from the game's server,
 * which is the only place the answers are kept.
 * @param verdict `{answer, share}` for a match; null or `{answer: null}` for none
 */
export function resultFrom(prompt, typed, verdict) {
  const matched = Boolean(verdict?.answer) && Number.isFinite(verdict.share);
  const share = matched ? verdict.share : null;
  const floors = floorsFor(share);
  return {
    promptId: prompt.id,
    typed: String(typed ?? '').trim().slice(0, MAX_TYPED),
    answer: matched ? String(verdict.answer) : null,
    share,
    rank: rankFor(share).key,
    floors,
    metres: floors * FLOOR_METRES,
  };
}

const totalMetres = (results) => results.reduce((sum, r) => sum + r.metres, 0);

function fitsPrompt(result, prompt) {
  return Boolean(result) &&
    result.promptId === prompt.id &&
    Object.hasOwn(RANKS, result.rank) &&
    Number.isFinite(result.metres);
}

function usableSaved(prompts, saved) {
  const empty = { results: [], shown: 0 };
  if (!saved || !Array.isArray(saved.results)) return empty;
  const results = saved.results;
  const fits = results.length <= prompts.length &&
    results.every((r, i) => fitsPrompt(r, prompts[i]));
  if (!fits) return empty;
  // At most one prompt can have been on screen without an answer.
  const shown = Number.isInteger(saved.shown)
    ? Math.min(saved.shown, results.length + 1, prompts.length)
    : results.length;
  return { results: results.map((r) => ({ ...r })), shown };
}

/**
 * @param prompts the round's prompts, in order
 * @param saved optional `{results, shown}` from an earlier visit. `shown` is how many
 *   prompts have been put on screen; one shown but unanswered is forfeited at Street level.
 *   Saved data that does not fit these prompts (or comes from the old game) is ignored.
 */
export function createRound(prompts, saved = null) {
  const { results, shown } = usableSaved(prompts, saved);
  while (results.length < shown) results.push(judge(prompts[results.length], ''));

  return {
    prompts,
    results,
    maxHeight: prompts.length * MAX_ANSWER_METRES,
    get index() { return results.length; },
    get done() { return results.length >= prompts.length; },
    get height() { return totalMetres(results); },
    current() { return prompts[results.length] ?? null; },
    /** @param verdict the server's `{answer, share}`; left out, the prompt's own answers are used */
    submit(typed, verdict) {
      if (results.length >= prompts.length) throw new Error('The round is already finished.');
      const prompt = prompts[results.length];
      const result = verdict === undefined ? judge(prompt, typed) : resultFrom(prompt, typed, verdict);
      results.push(result);
      return result;
    },
  };
}

/** Three lines to paste to friends: the height, one symbol per prompt, the costume. No answers. */
export function shareText(number, results, costumeName) {
  const height = formatMetres(totalMetres(results));
  const max = formatMetres(results.length * MAX_ANSWER_METRES);
  const symbols = results.map((r) => RANKS[r.rank].symbol).join('');
  return `Windfall climb ${number}: ${height} of ${max}\n${symbols}\nClimbed as ${costumeName}`;
}
