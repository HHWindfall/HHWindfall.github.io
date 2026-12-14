// Decides which answer on a prompt's board, if any, a player's typed text means.

const ROMAN = { ii: '2', iii: '3', iv: '4' };

/** Reduce text to a comparable form: case, accents, punctuation, plurals and filler words removed. */
export function normalize(text) {
  let tokens = String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  while (tokens.length && tokens[0] === 'the') tokens.shift();
  tokens = tokens.map((t) => ROMAN[t] ?? (t.length >= 4 && t.endsWith('s') ? t.slice(0, -1) : t));
  if (tokens.length > 1 && tokens.at(-1) === 'i') tokens[tokens.length - 1] = '1';
  if (tokens.length > 1 && tokens.at(-1) === 'club') tokens.pop();
  return tokens.join(' ');
}

/** Edits to turn a into b: a wrong, missing or extra letter, or two swapped neighbours, each count one. */
function editDistance(a, b) {
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], prev2[j - 2] + 1);
      }
    }
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

// Longer words leave more room for misspelling. Under four letters, only exact counts.
const allowedEdits = (length) => (length < 4 ? 0 : length < 9 ? 1 : 2);
const MAX_TOTAL_EDITS = 3;
const squash = (s) => s.replaceAll(' ', '');
const digits = (s) => s.replace(/\D/g, '');
const FILLER = new Set(['and', 'of', 'the', 'a', 'an']);
const words = (s) => s.split(' ').filter((w) => !FILLER.has(w));

/** How far typed is from one spelling, or Infinity when it is not close enough to count. */
function closeness(key, spelling) {
  // Numbers carry meaning (Algebra 1 vs Algebra 2), so they must match exactly.
  if (digits(key) !== digits(spelling)) return Infinity;

  // Same number of words: each word may be misspelled a little.
  const typedWords = key.split(' ');
  const answerWords = spelling.split(' ');
  if (typedWords.length === answerWords.length) {
    let total = 0;
    for (let i = 0; i < typedWords.length; i++) {
      const d = editDistance(typedWords[i], answerWords[i]);
      if (d > allowedEdits(Math.min(typedWords[i].length, answerWords[i].length))) total = Infinity;
      total += d;
    }
    if (total <= MAX_TOTAL_EDITS) return total;
  }

  // Missing or extra spaces: "fieldhockey", "foot ball". At most one other slip.
  const a = squash(key);
  const b = squash(spelling);
  if (a === b) return 0;
  if (Math.min(a.length, b.length) >= 5 && editDistance(a, b) <= 1) return 1.5;

  // Most of the answer, with a word left off: "walter arts" for "Walter Arts Center".
  const have = new Set(words(spelling));
  const typed = words(key);
  if (a.length >= 4 && a.length >= b.length * 0.6 && typed.length
    && typed.every((w) => have.has(w))) return 3.5;

  return Infinity;
}

/**
 * @param {string} typed what the player typed
 * @param {{answer: string, share: number, accept?: string[]}[]} answers the prompt's board
 * @returns the matching board entry, or null. An exact match wins; otherwise the single
 *   closest answer wins, and a tie between two answers is no match.
 */
export function matchAnswer(typed, answers) {
  const key = normalize(typed);
  if (!key) return null;

  const spellings = answers.map((a) => [a.answer, ...(a.accept ?? [])].map(normalize));

  const exact = answers.findIndex((_, i) => spellings[i].includes(key));
  if (exact !== -1) return answers[exact];

  const scores = spellings.map((list) => Math.min(...list.map((s) => closeness(key, s))));
  const best = Math.min(...scores);
  if (best === Infinity) return null;
  const winners = answers.filter((_, i) => scores[i] === best);
  return winners.length === 1 ? winners[0] : null;
}
