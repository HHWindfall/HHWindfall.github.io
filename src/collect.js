// Remembers whether today's end-of-round survey has been filled in on this device.
// The answers themselves are sent by play.js.
const DONE_KEY = 'windfall:survey:v1';
export const MAX_SURVEY = 30;

export function surveyDone(dayKey) {
  try { return localStorage.getItem(DONE_KEY) === dayKey; } catch { return false; }
}

export function markSurveyDone(dayKey) {
  try { localStorage.setItem(DONE_KEY, dayKey); } catch { /* plays on without storage */ }
}
