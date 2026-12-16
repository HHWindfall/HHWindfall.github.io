// The game is closed over the break. It opens again by itself on REOPENS.
export const REOPENS = '2027-01-06';

/** The local date as YYYY-MM-DD. */
export function localDay(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** True while the game is closed: every day before REOPENS. */
export function isOffline(day = localDay(), reopens = REOPENS) {
  return day < reopens;
}
