// Heights worth bragging about: the landmarks a climb passes, and how to write a height.
// Pure: no clock, no screen, no storage.

export const MILESTONES = [
  { metres: 6, name: 'a giraffe' },
  { metres: 25, name: "the arcade gorilla's girders" },
  { metres: 93, name: 'the Statue of Liberty' },
  { metres: 203, name: 'BOK Tower, Tulsa' },
  { metres: 330, name: 'the Eiffel Tower' },
  { metres: 443, name: 'the Empire State Building' },
  { metres: 508, name: 'Taipei 101' },
  { metres: 632, name: 'Shanghai Tower' },
  { metres: 828, name: 'Burj Khalifa' },
  { metres: 979, name: 'Angel Falls' },
  { metres: 1000, name: 'one kilometre' },
  { metres: 1372, name: 'the roof' },
];

/**
 * The landmarks either side of a height.
 * @returns {{passed: object|null, next: object|null}} `passed` is the highest milestone at or
 *   below `metres`; `next` is the lowest one above it. Either can be null.
 */
export function milestonesAt(metres) {
  let passed = null;
  for (const milestone of MILESTONES) {
    if (milestone.metres > metres) return { passed, next: milestone };
    passed = milestone;
  }
  return { passed, next: null };
}

/** 1372 -> "1,372 m" */
export function formatMetres(n) {
  const digits = String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  return `${digits} m`;
}
