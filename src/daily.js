// Picks the day's round from the calendar date.

const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m, d) / 86400000);

/**
 * @param {Date} date now, read in the player's local time
 * @param {{launchDate: string, rounds: string[][], prompts: {id: string}[], specials?: Record<string, string[]>}} bank
 * @returns {{number: number, dayKey: string, prompts: object[]}}
 */
export function pickRound(date, bank) {
  const [ly, lm, ld] = bank.launchDate.split('-').map(Number);
  const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
  const elapsed = Math.max(0, dayNumber(y, m, d) - dayNumber(ly, lm - 1, ld));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = `${y}-${pad(m + 1)}-${pad(d)}`;
  // A hand-picked set for one date wins over the usual rotation.
  const ids = bank.specials?.[dayKey] ?? bank.rounds[elapsed % bank.rounds.length];
  const byId = new Map(bank.prompts.map((p) => [p.id, p]));
  return {
    number: elapsed + 1,
    dayKey,
    prompts: ids.map((id) => byId.get(id)),
  };
}
