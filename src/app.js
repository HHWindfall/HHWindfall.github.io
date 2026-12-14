// Screens: draws the game, runs the 25-second clock, saves progress and the profile.
import { LAUNCH_DATE, PROMPTS, ROUNDS, SPECIAL_DAYS } from './questions.js';
import { pickRound } from './daily.js';
import { createRound, shareText, floorsFor, RANKS, FLOOR_METRES, MAX_TYPED } from './round.js';
import { MILESTONES, milestonesAt, formatMetres } from './climb.js';
import { COSTUMES, costumeById, creditClimb, statusOf, getCostume, wear } from './wardrobe.js';
import { loadDay, saveDay, loadProfile, saveProfile, loadName, saveName, MAX_NAME } from './storage.js';
import { createTower } from './tower.js';
import { surveyDone, markSurveyDone, MAX_SURVEY } from './collect.js';
import { askJudge, finishDay, sendSurvey } from './play.js';
import {
  currentAccount, signIn, createAccount, signOut, myScore, rankings, MAX_USERNAME, BOARD_SIZE,
} from './account.js';

const SECONDS = 25;
const screen = document.getElementById('screen');
const announcer = document.getElementById('announce');
const tower = createTower(document.getElementById('tower'));

const today = pickRound(new Date(), { launchDate: LAUNCH_DATE, prompts: PROMPTS, rounds: ROUNDS, specials: SPECIAL_DAYS });
const saved = loadDay(today.dayKey);
const round = createRound(today.prompts, saved);
const resumed = round.index > 0 && !round.done;
const forfeited = Array.isArray(saved?.results) && round.results.length > saved.results.length;
let profile = loadProfile();
// Feat costumes this climb made claimable. `fresh` is false when the climb was
// paid in on an earlier visit, so we can only say what is still waiting.
let unlocked = null;
let stopClock = () => {};
// Kept in memory too, so the name box is not shown twice where storage is unavailable.
let playerName = loadName();
// The rankings account signed in on this device, if any. Its username is the player's name.
let account = currentAccount();
if (account) playerName = account.username;
// Set when this account already climbed today on another device: one climb a day.
let lockedMetres = null;
let posting = null;
let atStart = false;

const save = (shown) => saveDay(today.dayKey, { results: round.results, shown });
if (saved) save(round.index); // records any prompt forfeited by leaving mid-round

/** Tiny element builder. Text always goes in as text, never as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child != null && child !== false) node.append(child);
  }
  return node;
}

function show(playing, ...nodes) {
  stopClock();
  atStart = false;
  document.body.classList.toggle('playing', playing);
  screen.replaceChildren(...nodes.filter((n) => n != null && n !== false));
}

/** Says something to screen readers without moving focus. */
function announce(text) {
  if (!announcer) return;
  announcer.textContent = '';
  setTimeout(() => { announcer.textContent = text; }, 50);
}

const promptById = (id) => today.prompts.find((p) => p.id === id);
const rankOf = (result) => RANKS[result.rank] ?? RANKS.street;
const saidOf = (result) => result.answer ?? (result.typed ? `“${result.typed}”` : 'No answer');
const wearingName = () => costumeById(profile.wearing)?.name ?? 'Rookie';
const claimableFeats = () =>
  COSTUMES.filter((c) => c.kind === 'feat' && statusOf(profile, c.id) === 'available');

/** Pays a finished round into the profile. creditClimb makes sure a day pays once. */
function payIn() {
  if (!round.done) return;
  profile = loadProfile(); // another tab may have changed it
  if (profile.credited === today.dayKey) {
    if (unlocked) return; // paid in during this visit: keep what it unlocked
    unlocked = {
      fresh: false,
      ids: claimableFeats().filter((c) => c.cost <= round.height).map((c) => c.id),
    };
    return;
  }
  const before = new Set(claimableFeats().map((c) => c.id));
  profile = creditClimb(profile, today.dayKey, round.height);
  saveProfile(profile);
  unlocked = {
    fresh: true,
    ids: claimableFeats().filter((c) => !before.has(c.id)).map((c) => c.id),
  };
}

/** Puts the tower back in step with the saved round. */
function drawTower() {
  tower.reset();
  let height = 0;
  for (const result of round.results) {
    height += result.metres;
    tower.mark(height, rankOf(result).key);
  }
  tower.setCostume(profile.wearing);
  tower.setHeight(round.height, { animate: false });
}

/** A costume's picture, or its first letter when the picture is missing. */
function costumePic(costume) {
  const img = el('img', { alt: '', hidden: true, decoding: 'async' });
  img.addEventListener('load', () => { img.hidden = false; });
  img.addEventListener('error', () => img.remove());
  img.src = `assets/costumes/${costume.id}.png`;
  return el('span', { class: 'card-pic', 'aria-hidden': 'true' },
    el('span', { class: 'pic-letter' }, costume.name.charAt(0).toUpperCase()), img);
}

function statsRow() {
  return el('dl', { class: 'stats' },
    el('div', { class: 'stat' },
      el('dt', {}, 'Bank'), el('dd', {}, formatMetres(profile.bank))),
    el('div', { class: 'stat' },
      el('dt', {}, 'Best climb'), el('dd', {}, formatMetres(profile.best))));
}

// ── start ──
function startScreen() {
  const label = resumed ? `Carry on climb ${today.number}` : `Start climb ${today.number}`;
  const locked = lockedMetres != null && !round.done;
  const play = locked
    ? el('button', { class: 'btn', type: 'button', onclick: () => rankingsScreen(startScreen) }, 'Today\u2019s HH rankings')
    : el('button', { class: 'btn', type: 'button', onclick: promptScreen }, label);
  const metresFor = (share) => floorsFor(share) * FLOOR_METRES;
  const rankRows = [
    [RANKS.helipad, 'Under 5%', `${metresFor(4)} to ${metresFor(0)} m`],
    [RANKS.express, '5 to 14%', `${metresFor(14)} to ${metresFor(5)} m`],
    [RANKS.lift, '15 to 29%', `${metresFor(29)} to ${metresFor(15)} m`],
    [RANKS.stairs, '30% or more', `${metresFor(100)} to ${metresFor(30)} m`],
    [RANKS.street, 'Not one of the answers', '0 m'],
  ];

  show(false,
    el('h1', { class: 'title' }, 'Windfall'),
    el('p', { class: 'lede' },
      'Seven prompts about Holland Hall. 25 seconds each. The rarer your answer, the higher you climb.'),
    locked && el('p', { class: 'unlock' },
      `${account.username} already climbed today and reached ${formatMetres(lockedMetres)}. `
      + `It is one climb a day. Climb ${today.number + 1} opens at midnight.`),
    play,
    !locked && resumed && el('p', { class: 'quiet center' },
      forfeited
        ? `You left during prompt ${round.index}, so it stayed at street level. You are ${formatMetres(round.height)} up.`
        : `You are ${formatMetres(round.height)} up.`),
    statsRow(),
    el('button', {
      class: 'btn alt', type: 'button', onclick: () => costumesScreen(startScreen),
    }, 'Costumes'),
    !locked && el('button', {
      class: 'btn alt', type: 'button', onclick: () => rankingsScreen(startScreen),
    }, 'Today\u2019s HH rankings'),
    account
      ? el('p', { class: 'quiet center' }, `Signed in as ${account.username}. `,
        el('button', {
          class: 'link', type: 'button', onclick: () => { signOut(); setAccount(null); startScreen(); },
        }, 'Sign out'))
      : playerName && el('p', { class: 'quiet center' }, `Climbing as ${playerName}. `,
        el('button', { class: 'link', type: 'button', onclick: () => nameGate(startScreen) }, 'Change name'),
        ' or ',
        el('button', {
          class: 'link', type: 'button', onclick: () => accountGate({ mode: 'in', then: signedInAtStart }),
        }, 'sign in for rankings')),
    el('details', {},
      el('summary', {}, 'How it works'),
      el('ul', {},
        el('li', {}, 'Everyone gets the same seven prompts each day, and one climb.'),
        el('li', {}, 'Make an account with a username and password to put your climb on the HH rankings. Your username and each day\u2019s height can be seen by anyone with the link. An account gets one climb a day, on any device.'),
        el('li', {}, 'You have 25 seconds for each prompt. If your answer is not on the list you can keep trying until the clock runs out. Spelling is forgiving.'),
        el('li', {}, `The fewer students who would give your answer, the more floors you climb. One floor is ${FLOOR_METRES} m.`),
        el('li', {}, `A perfect round reaches the roof at ${formatMetres(round.maxHeight)}.`),
        el('li', {}, 'If you leave mid-round, the prompt on screen stays at street level.'),
        el('li', {}, 'Every metre you climb goes in your bank to spend on costumes. Some costumes can only be earned with one great climb.')),
      el('table', { class: 'guide' },
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col' }, 'Rank'),
          el('th', { scope: 'col' }, 'Students who would say it'),
          el('th', { scope: 'col', class: 'num' }, 'Climb'))),
        el('tbody', {}, rankRows.map(([rank, who, climb]) => el('tr', {},
          el('td', {}, el('span', { class: `rank-dot rank-${rank.key}`, 'aria-hidden': 'true' }), rank.name),
          el('td', {}, who),
          el('td', { class: 'num' }, climb))))),
      el('h2', { class: 'group-title' }, 'Heights to beat'),
      el('ul', { class: 'heights' }, MILESTONES.map((m) => el('li', {},
        el('span', {}, m.name), el('b', {}, formatMetres(m.metres))))),
      el('p', { class: 'quiet' },
        'The percentages are estimates for now. After each climb you are asked what most students would say, and those answers replace the estimates. Your answers are saved with the name you entered, and only the student who runs the game can see them.')),
  );
  atStart = true;
  play.focus({ preventScroll: true });
}

// ── prompt ──
function statusRow(at) {
  return el('div', { class: 'status' },
    el('div', { class: 'status-where' },
      el('span', {}, `Prompt ${at + 1} of ${today.prompts.length}`),
      el('ol', { class: 'pips', 'aria-hidden': 'true' },
        today.prompts.map((_, i) => {
          const result = round.results[i];
          const state = result ? ` done rank-${rankOf(result).key}` : i === at ? ' now' : '';
          return el('li', { class: `pip${state}` });
        }))),
    el('div', { class: 'height-plate' },
      el('span', { class: 'plate-label' }, 'Height'),
      el('b', { class: 'plate-num' }, formatMetres(round.height))));
}

function promptScreen() {
  const prompt = round.current();
  if (!prompt) return afterRound();
  save(round.index + 1); // this prompt is now on screen: leaving forfeits it

  const fill = el('div', { class: 'clock-fill' });
  const num = el('span', { class: 'clock-num' }, `${SECONDS} s`);
  const clock = el('div', { class: 'clock', role: 'timer', 'aria-label': 'Time left' },
    el('div', { class: 'clock-track' }, fill), num);
  const input = el('input', {
    id: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off',
    autocorrect: 'off', spellcheck: 'false', maxlength: String(MAX_TYPED), enterkeyhint: 'done',
    'aria-describedby': 'prompt-text',
    onkeydown: (event) => { if (event.repeat && event.key === 'Enter') event.preventDefault(); },
  });

  let locked = false;
  let checking = false;
  let timeUp = false;
  const tryAgain = el('p', { class: 'try-again', role: 'status' });
  const lockButton = el('button', { class: 'btn', type: 'submit' }, 'Lock it in');
  const guess = (typed, final, log = true) => askJudge({
    day: today.dayKey, promptId: prompt.id, typed, final, name: playerName, log,
  });
  // The answers are kept on the server, so every guess is checked there.
  const lockIn = async (byClock = false) => {
    if (locked) return;
    if (byClock) timeUp = true;
    if (checking) return; // the check already running closes the prompt once it is back
    const typed = input.value.trim();
    if (!byClock && !typed) {
      tryAgain.textContent = 'Type an answer first.';
      input.focus({ preventScroll: true });
      return;
    }
    checking = true;
    lockButton.disabled = true;
    if (!byClock) tryAgain.textContent = 'Checking…';
    let verdict = await guess(typed, byClock);
    // The clock ran out while a guess that missed was being checked: close the prompt.
    if (timeUp && !byClock && !verdict?.answer) verdict = await guess(typed, true, false) ?? verdict;
    checking = false;
    lockButton.disabled = false;
    if (locked) return;
    if (!timeUp && !verdict?.answer) {
      // Not on the list, or not checked: they keep trying until time is up.
      tryAgain.textContent = verdict
        ? `“${typed}” is not one of the answers. Try another.`
        : 'Could not check that. Check your connection and try again.';
      if (verdict) input.value = '';
      input.focus({ preventScroll: true });
      return;
    }
    locked = true;
    const result = round.submit(typed, verdict ?? null);
    save(round.index);
    if (round.done) payIn();
    revealScreen(result, timeUp && !result.answer);
  };

  const form = el('form', {
    class: 'answer-form',
    onsubmit: (event) => { event.preventDefault(); lockIn(); },
  },
    el('label', { for: 'answer' }, 'Your answer', input),
    tryAgain,
    lockButton);

  show(true, statusRow(round.index), clock, el('p', { class: 'prompt-text', id: 'prompt-text' }, prompt.prompt), form);
  input.focus({ preventScroll: true });

  const deadline = Date.now() + SECONDS * 1000; // wall clock: keeps running while a phone sleeps the page
  let frame;
  const tick = () => {
    const left = Math.max(0, deadline - Date.now());
    fill.style.transform = `scaleX(${left / (SECONDS * 1000)})`;
    const secs = Math.ceil(left / 1000);
    if (num.textContent !== `${secs} s`) num.textContent = `${secs} s`;
    clock.classList.toggle('late', secs <= 5);
    if (left <= 0) return lockIn(true);
    frame = requestAnimationFrame(tick);
  };
  // rAF pauses in a hidden tab; this makes sure time still runs out there.
  const backstop = setTimeout(() => lockIn(true), SECONDS * 1000 + 250);
  const onReturn = () => { if (Date.now() >= deadline) lockIn(true); };
  document.addEventListener('visibilitychange', onReturn);
  stopClock = () => {
    cancelAnimationFrame(frame);
    clearTimeout(backstop);
    document.removeEventListener('visibilitychange', onReturn);
    stopClock = () => {};
  };
  tick();
}

// ── reveal ──
function revealScreen(result, byClock) {
  const rank = rankOf(result);
  const prompt = promptById(result.promptId);
  tower.mark(round.height, rank.key);
  tower.setHeight(round.height, { animate: true });

  const said = saidOf(result);
  const gain = `+${formatMetres(result.metres)}`;
  const why = result.answer ? ` (${result.floors} floors). About ${result.share}% would say this.`
    : result.typed ? 'That is not one of the answers.'
      : byClock ? 'The clock ran out.' : 'No answer given.';

  const was = milestonesAt(round.height - result.metres).passed;
  const now = milestonesAt(round.height).passed;
  const passedNote = !now || (was && was.metres >= now.metres) ? null
    : round.height >= round.maxHeight ? 'You reached the roof.'
      : `You climbed past ${now.name} (${formatMetres(now.metres)}).`;

  const next = el('button', {
    class: 'btn', type: 'button', onclick: promptScreen,
    onkeydown: (event) => { if (event.repeat) event.preventDefault(); },
  },
    round.done ? 'See my climb' : 'Next prompt');

  show(true,
    statusRow(round.index - 1),
    el('div', { class: 'reveal' },
      el('p', { class: 'quiet' }, prompt.prompt),
      el('p', { class: `rank-chip rank-${rank.key}` }, rank.name),
      el('p', { class: 'said' }, said),
      el('p', { class: 'gain' }, result.answer ? [el('b', {}, gain), why] : why),
      result.answer && el('p', { class: 'quiet' }, rank.remark),
      passedNote && el('p', { class: 'passed-note' }, passedNote)),
    next,
  );
  announce([`${rank.name}.`, `${said}.`, result.answer ? gain + why : why, passedNote]
    .filter(Boolean).join(' '));
  next.focus({ preventScroll: true });
}

// ── survey ──
// After the climb, and before the result: what would most students say to each of
// today's prompts? These answers are what the rarity numbers will be built from.
function afterRound() {
  payIn();
  ensurePosted(); // signed-in players go on the rankings as soon as the climb ends
  if (surveyDone(today.dayKey)) resultScreen(); else surveyScreen();
}

function surveyScreen() {
  const inputs = round.prompts.map((prompt, i) => {
    const input = el('input', {
      id: `survey-${i}`, type: 'text', required: true, maxlength: String(MAX_SURVEY),
      autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
    });
    return { prompt, input };
  });
  const send = el('button', { class: 'btn', type: 'submit' }, 'Send and see my climb');
  const form = el('form', {
    class: 'answer-form survey',
    onsubmit: async (event) => {
      event.preventDefault();
      if (send.disabled) return;
      send.disabled = true;
      send.textContent = 'Sending…';
      const common = Object.fromEntries(inputs.map(({ prompt, input }) => [prompt.id, input.value]));
      await sendSurvey(today.dayKey, common, playerName);
      // Sent or not (no signal, say), the player is not held here twice.
      markSurveyDone(today.dayKey);
      resultScreen();
    },
  },
    inputs.map(({ prompt, input }, i) =>
      el('label', { for: `survey-${i}` }, prompt.prompt.replace(/^Name /, 'Most people would name '), input)),
    send);

  const heading = el('h1', { class: 'screen-title', tabindex: '-1' }, 'One last thing');
  show(false,
    heading,
    el('p', {}, 'No clock this time. For each of today\u2019s prompts, type the one answer you think most students would give. A word or two is plenty.'),
    el('p', { class: 'quiet' }, 'Your answers are saved with the name you entered and turn the game\u2019s guesses into real numbers.'),
    form);
  heading.focus({ preventScroll: true });
}

// ── result ──
function resultScreen() {
  payIn();
  const status = el('p', { class: 'quiet center copied', role: 'status' });

  const copy = el('button', {
    class: 'btn', type: 'button',
    onclick: async () => {
      const text = shareText(today.number, round.results, wearingName());
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Copied. Paste it to a friend.';
      } catch {
        const box = el('textarea', { class: 'share-box', rows: '3', readonly: true, 'aria-label': 'Your climb' });
        box.value = text;
        status.replaceChildren('Copy this:', box);
        box.select();
      }
    },
  }, 'Copy my climb');

  const boardNote = el('p', { class: 'quiet center', role: 'status' });
  postedNote().then((text) => { boardNote.textContent = text; });

  const { passed, next } = milestonesAt(round.height);
  const waiting = (unlocked?.ids ?? [])
    .filter((id) => statusOf(profile, id) === 'available')
    .map((id) => costumeById(id)?.name)
    .filter(Boolean);

  show(false,
    el('h1', { class: 'screen-title center' }, `Climb ${today.number}`),
    el('p', { class: 'total' },
      el('b', { class: 'total-num' }, formatMetres(round.height)),
      el('span', { class: 'total-of' }, `of ${formatMetres(round.maxHeight)}`)),
    el('ul', { class: 'facts' },
      el('li', {}, passed
        ? `Highest landmark passed: ${passed.name} (${formatMetres(passed.metres)}).`
        : 'No landmark passed this time.'),
      el('li', {}, next
        ? `Next up: ${next.name}, ${formatMetres(next.metres - round.height)} higher.`
        : 'There is nothing higher. That was a perfect climb.'),
      el('li', {}, `${unlocked?.fresh ? `${formatMetres(round.height)} banked. ` : ''}You have ${formatMetres(profile.bank)} to spend.`)),
    waiting.length > 0 && el('p', { class: 'unlock' },
      el('b', {}, unlocked?.fresh ? `New costume${waiting.length > 1 ? 's' : ''} unlocked: ` : 'Waiting to be claimed: '),
      `${waiting.join(', ')}. Claim ${waiting.length > 1 ? 'them' : 'it'} in Costumes.`),
    el('table', { class: 'rows' },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'Prompt and answer'),
        el('th', { scope: 'col' }, 'Rank'),
        el('th', { scope: 'col', class: 'num' }, 'Metres'))),
      el('tbody', {}, round.results.map((r) => el('tr', {},
        el('td', {},
          el('span', { class: 'what' }, promptById(r.promptId).prompt),
          saidOf(r)),
        el('td', {},
          el('span', { class: `rank-dot rank-${rankOf(r).key}`, 'aria-hidden': 'true' }), rankOf(r).name),
        el('td', { class: 'num' }, `+${formatMetres(r.metres)}`))))),
    copy,
    status,
    account
      ? el('button', {
        class: 'btn alt', type: 'button', onclick: () => rankingsScreen(resultScreen),
      }, 'Today\u2019s HH rankings')
      : el('button', {
        class: 'btn alt', type: 'button',
        onclick: () => accountGate({ mode: 'new', then: () => rankingsScreen(resultScreen) }),
      }, 'Join today\u2019s HH rankings'),
    account
      ? boardNote
      : el('p', { class: 'quiet center' }, 'Make a username and password to put this climb on the rankings, or ',
        el('button', { class: 'link', type: 'button', onclick: () => rankingsScreen(resultScreen) }, 'just look'), '.'),
    el('button', {
      class: 'btn alt', type: 'button', onclick: () => costumesScreen(resultScreen),
    }, 'Costumes'),
    el('p', { class: 'quiet center' }, `Climb ${today.number + 1} opens at midnight.`),
  );
  copy.focus({ preventScroll: true });
}

// ── costumes ──
function costumesScreen(back, note = null, focusId = null) {
  const act = (change, costume, done) => () => {
    try {
      profile = change(loadProfile(), costume.id);
      saveProfile(profile);
      tower.setCostume(profile.wearing);
      costumesScreen(back, { text: done }, costume.id);
    } catch (error) {
      costumesScreen(back, { text: error?.message || 'That did not work. Try again.', error: true }, costume.id);
    }
  };

  const buttons = new Map();
  const card = (costume) => {
    const status = statusOf(profile, costume.id);
    const price = formatMetres(costume.cost);
    const career = costume.kind === 'career';

    const cost = costume.kind === 'starter' ? 'Free. Yours from the start.'
      : career ? `Costs ${price} from your bank.`
        : `Earned by climbing ${price} in one round.`;
    const short = career && status === 'locked'
      ? ` You need ${formatMetres(costume.cost - profile.bank)} more.` : '';

    let label, onclick = null;
    if (status === 'wearing') label = 'Wearing';
    else if (status === 'owned') {
      label = 'Wear';
      onclick = act(wear, costume, `You are now climbing as ${costume.name}.`);
    } else if (status === 'available') {
      label = career ? `Buy for ${price}` : 'Claim';
      onclick = act(getCostume, costume, `${costume.name} is yours. Press Wear to put it on.`);
    } else label = career ? `Buy for ${price}` : `Need ${price} in one climb`;

    const button = el('button', {
      class: 'btn small', type: 'button', disabled: !onclick, onclick: onclick ?? (() => {}),
      'aria-label': `${label}: ${costume.name}`,
    }, label);
    buttons.set(costume.id, button);

    return el('li', { class: `card is-${status}` },
      costumePic(costume),
      el('div', { class: 'card-body' },
        el('h3', { class: 'card-name' }, costume.name),
        el('p', { class: 'card-blurb' }, costume.blurb),
        el('p', { class: 'card-cost' }, cost + short)),
      button);
  };

  const group = (title, kinds) => [
    el('h2', { class: 'group-title' }, title),
    el('ul', { class: 'cards' }, COSTUMES.filter((c) => kinds.includes(c.kind)).map(card)),
  ];

  const backButton = el('button', { class: 'btn alt small', type: 'button', onclick: back }, 'Back');

  show(false,
    el('div', { class: 'wardrobe-head' },
      el('h1', { class: 'screen-title' }, 'Costumes'), backButton),
    el('p', { class: 'quiet' }, `You are climbing as ${wearingName()}.`),
    statsRow(),
    note && el('p', { class: `notice${note.error ? ' error' : ''}`, role: note.error ? 'alert' : 'status' }, note.text),
    ...group('Bought with metres', ['starter', 'career']),
    ...group('Earned in one climb', ['feat']),
  );
  if (note && !note.error) announce(note.text);

  const target = buttons.get(focusId);
  if (target && !target.disabled) target.focus({ preventScroll: true });
  else {
    if (!focusId) window.scrollTo(0, 0);
    backButton.focus({ preventScroll: Boolean(focusId) });
  }
}

// After the first name is entered, redraw the start screen so it shows the name.
function startScreenIfIdle() {
  if (!round.done) startScreen();
}

// ── name ──
// A small box over the dimmed game. Nothing else can be used until a name is entered.
function nameGate(then) {
  let switching = false;
  const input = el('input', {
    id: 'player-name', type: 'text', required: true, maxlength: String(MAX_NAME),
    autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go',
  });
  input.value = playerName;
  const dialog = el('dialog', { class: 'gate', 'aria-labelledby': 'gate-title' },
    el('form', {
      method: 'dialog',
      onsubmit: (event) => {
        event.preventDefault();
        if (!input.value.trim()) { input.value = ''; input.focus(); return; }
        playerName = input.value.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
        saveName(playerName);
        dialog.close();
        then?.();
      },
    },
      el('h2', { id: 'gate-title', class: 'gate-title' }, 'Enter your name'),
      el('label', { for: 'player-name', class: 'gate-label' }, 'Your name', input),
      el('p', { class: 'quiet gate-note' }, 'Your name is saved with the answers you type, so the student who runs the game can see them.'),
      el('button', { class: 'btn', type: 'submit' }, 'Start game'),
      el('p', { class: 'quiet gate-note center' }, 'Want to be on the HH rankings? ',
        el('button', {
          class: 'link', type: 'button',
          onclick: () => {
            switching = true;
            dialog.close();
            accountGate({
              mode: 'in',
              then: () => { then?.(); checkLock(); },
              onCancel: () => { if (!playerName) nameGate(then); },
            });
          },
        }, 'Sign in'))));
  dialog.addEventListener('cancel', (event) => { if (!playerName) event.preventDefault(); });
  // Browsers let a second Escape through, so a box closed without a name opens again.
  dialog.addEventListener('close', () => {
    if (playerName || switching) dialog.remove();
    else { dialog.showModal(); input.focus(); }
  });
  document.body.append(dialog);
  if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  input.focus();
}

// ── rankings accounts ──
function setAccount(next) {
  account = next;
  posting = null;
  lockedMetres = null;
  if (account) { playerName = account.username; saveName(playerName); }
}

/** Puts this climb on the rankings, once. The server adds up the height from what it recorded. */
function ensurePosted() {
  if (!account || !round.done) return Promise.resolve({ state: 'none' });
  posting ??= (async () => {
    // Each answer is sent again first. Ones the server already has are kept as they are;
    // any it missed (a guest who signs up at the end, a dropped connection) are judged now.
    for (const r of round.results) {
      await askJudge({ day: today.dayKey, promptId: r.promptId, typed: r.typed, final: true, log: false });
    }
    return finishDay(today.dayKey);
  })();
  return posting.then((out) => {
    if (out.state === 'failed') posting = null; // tried again the next time a screen asks
    if (out.state === 'signed-out') setAccount(null);
    return out;
  });
}

/** What the result screen says about the rankings. */
async function postedNote() {
  const name = account?.username;
  const out = await ensurePosted();
  if (out.state === 'saved' || out.state === 'already') {
    return out.metres === round.height
      ? `This climb is on today’s rankings as ${name}.`
      : `${name} is on today’s rankings at ${formatMetres(out.metres)}. The first answers an account gives each day are the ones that count.`;
  }
  if (out.state === 'signed-out') return 'Your sign-in ended, so this climb is not on the rankings.';
  if (out.state === 'failed') return 'Could not reach the rankings. Open them to try again.';
  return '';
}

/** One climb a day per account: stops a second climb on another device. */
async function checkLock() {
  if (!account || round.done) return;
  const metres = await myScore(today.dayKey);
  if (typeof metres !== 'number' || !account || round.done) return;
  lockedMetres = metres;
  if (atStart) startScreen();
}

function signedInAtStart() {
  startScreenIfIdle();
  checkLock();
}

async function rankingsScreen(back) {
  const body = el('div', { class: 'board' }, el('p', { class: 'quiet center' }, 'Loading the rankings.'));
  const backButton = el('button', { class: 'btn alt', type: 'button', onclick: back }, 'Back');
  show(false,
    el('h1', { class: 'screen-title center' }, 'HH rankings'),
    el('p', { class: 'quiet center' }, `Climb ${today.number}, today. One climb per account.`),
    body,
    backButton);
  backButton.focus({ preventScroll: true });

  if (round.done) await ensurePosted();
  const rows = await rankings(today.dayKey);
  if (!body.isConnected) return;
  if (!rows) {
    body.replaceChildren(
      el('p', { class: 'quiet center' }, 'Could not load the rankings. Check your connection.'),
      el('button', { class: 'btn small', type: 'button', onclick: () => rankingsScreen(back) }, 'Try again'));
    return;
  }
  if (rows.length === 0) {
    body.replaceChildren(el('p', { class: 'quiet center' }, 'Nobody is on today’s rankings yet.'));
    return;
  }
  body.replaceChildren(
    el('table', { class: 'rows' },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', class: 'num' }, 'Place'),
        el('th', { scope: 'col' }, 'Player'),
        el('th', { scope: 'col', class: 'num' }, 'Height'))),
      el('tbody', {}, rows.map((row) => el('tr', { class: row.me ? 'me' : '' },
        el('td', { class: 'num' }, String(row.place)),
        el('td', {}, row.username, row.me && el('span', { class: 'you' }, ' (you)')),
        el('td', { class: 'num' }, formatMetres(row.metres)))))),
    ...(rows.length >= BOARD_SIZE ? [el('p', { class: 'quiet center' }, `Showing the top ${BOARD_SIZE}.`)] : []));
  announce(`Rankings loaded. ${rows.length} ${rows.length === 1 ? 'player' : 'players'}.`);
}

/** The sign-in and make-an-account box. */
function accountGate({ mode = 'in', then, onCancel } = {}) {
  let creating = mode === 'new';
  let finished = false;
  let busy = false;
  const user = el('input', {
    id: 'account-user', type: 'text', required: true, maxlength: String(MAX_USERNAME),
    autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false',
  });
  const pass = el('input', { id: 'account-pass', type: 'password', required: true, maxlength: '72' });
  const title = el('h2', { id: 'account-title', class: 'gate-title' });
  const note = el('p', { class: 'quiet gate-note' });
  const problem = el('p', { class: 'gate-problem', role: 'alert' });
  const submit = el('button', { class: 'btn', type: 'submit' });
  const swap = el('button', {
    class: 'link', type: 'button', onclick: () => { creating = !creating; draw(); user.focus(); },
  });
  function draw() {
    title.textContent = creating ? 'Make an account' : 'Sign in';
    submit.textContent = creating ? 'Make account' : 'Sign in';
    swap.textContent = creating ? 'I already have an account' : 'Make a new account';
    pass.setAttribute('autocomplete', creating ? 'new-password' : 'current-password');
    note.textContent = creating
      ? 'Your username and each day’s height show on the HH rankings, which anyone with the link can see. Pick a username that is fine for school and a password you do not use anywhere else. A forgotten password cannot be reset.'
      : 'Sign in to put your climbs on the HH rankings.';
    problem.textContent = '';
  }
  const dialog = el('dialog', { class: 'gate', 'aria-labelledby': 'account-title' },
    el('form', {
      method: 'dialog',
      onsubmit: async (event) => {
        event.preventDefault();
        if (busy) return;
        busy = true;
        submit.disabled = true;
        problem.textContent = '';
        const result = creating
          ? await createAccount(user.value, pass.value)
          : await signIn(user.value, pass.value);
        busy = false;
        submit.disabled = false;
        if (result.error) { problem.textContent = result.error; return; }
        setAccount(result.account);
        finished = true;
        dialog.close();
        then?.();
      },
    },
      title,
      el('label', { for: 'account-user', class: 'gate-label' }, 'Username', user),
      el('label', { for: 'account-pass', class: 'gate-label' }, 'Password', pass),
      note,
      problem,
      submit,
      el('p', { class: 'gate-links' }, swap,
        el('button', { class: 'link', type: 'button', onclick: () => dialog.close() }, 'Back'))));
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!finished) onCancel?.();
  });
  draw();
  document.body.append(dialog);
  if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  user.focus();
}

drawTower();
if (round.done) afterRound();
else startScreen();
if (!playerName) nameGate(startScreenIfIdle);
checkLock();

// A page left open past midnight would keep showing yesterday. Reload into the new day,
// but never in the middle of a round.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || (round.index > 0 && !round.done)) return;
  const now = pickRound(new Date(), { launchDate: LAUNCH_DATE, prompts: PROMPTS, rounds: ROUNDS, specials: SPECIAL_DAYS });
  if (now.dayKey !== today.dayKey) location.reload();
});
