// Draws the tower column: the picture (or a drawn stand-in when it is missing),
// the metre ruler, the climber badge and a lit window for each answered prompt.
//
// Everything is placed by height. An element with class "at-height" and a
// --h value from 0 (street) to 1 (roof) is positioned by styles.css using the
// --street and --roof numbers on .tower.
import { MILESTONES } from './climb.js';
import { costumeById } from './wardrobe.js';

const ROOF_METRES = 1372;
const TOWER_ART = 'assets/tower.png';
const costumeArt = (id) => `assets/costumes/${id}.png`;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const fraction = (metres) => Math.min(1, Math.max(0, (Number(metres) || 0) / ROOF_METRES));
const place = (node, metres) => node.style.setProperty('--h', fraction(metres).toFixed(4));

/** An image that only appears once it has loaded, and removes itself if it cannot. */
function quietImage(src, className, onLoad) {
  const img = make('img', className);
  img.alt = '';
  img.hidden = true;
  img.decoding = 'async';
  img.addEventListener('load', () => { img.hidden = false; onLoad?.(); });
  img.addEventListener('error', () => img.remove());
  img.src = src;
  return img;
}

export function createTower(root) {
  root.replaceChildren();

  // ── the picture, with a drawn tower underneath in case it is missing ──
  const frame = make('div', 'tower-frame');
  const drawn = make('div', 'tower-drawn');
  drawn.append(
    make('div', 'moon'), make('div', 'ground'),
    make('div', 'slab slab-a'), make('div', 'slab slab-b'), make('div', 'slab slab-c'),
    make('div', 'mast'));
  const marks = make('div', 'tower-marks');
  const climber = make('div', 'climber at-height');
  const letter = make('span', 'climber-letter', 'R');
  climber.append(letter);
  frame.append(drawn, quietImage(TOWER_ART, 'tower-art', () => root.classList.add('has-art')), marks, climber);

  // ── the ruler ──
  const ruler = make('div', 'tower-ruler');
  const ticks = MILESTONES.map((milestone) => {
    const tick = make('div', 'tick at-height');
    place(tick, milestone.metres);
    const label = make('span', 'tick-label');
    label.append(
      make('span', 'tick-name', milestone.name),
      make('span', 'tick-m', `${milestone.metres.toLocaleString('en-US')} m`));
    tick.append(label, make('span', 'tick-line'));
    ruler.append(tick);
    return { node: tick, label, metres: milestone.metres };
  });

  root.append(ruler, frame);

  let height = 0;
  let placed = []; // heights of the lit windows so far

  /** Shows a tick's label only when it will not sit on top of another one. */
  function layoutLabels() {
    const frameHeight = frame.clientHeight;
    if (!frameHeight || !ticks.length) return;
    const styles = getComputedStyle(root);
    const percent = (name, fallback) => {
      const value = parseFloat(styles.getPropertyValue(name));
      return Number.isFinite(value) ? value : fallback;
    };
    const span = ((percent('--roof', 92) - percent('--street', 6)) / 100) * frameHeight;
    const minGap = (ticks[0].label.offsetHeight || 14) + 3;
    const y = (i) => (span * ticks[i].metres) / ROOF_METRES;

    // The next milestone to reach and the roof get first claim; then from the top down.
    const nextUp = ticks.findIndex((t) => t.metres > height);
    const order = [nextUp, ticks.length - 1, ...ticks.map((_, i) => ticks.length - 1 - i)]
      .filter((i) => i >= 0);
    const shown = [];
    for (const i of order) {
      if (shown.includes(i)) continue;
      if (shown.every((j) => Math.abs(y(i) - y(j)) >= minGap)) shown.push(i);
    }
    ticks.forEach((tick, i) => {
      tick.node.classList.toggle('unlabelled', !shown.includes(i));
      tick.node.classList.toggle('passed', tick.metres <= height);
      tick.node.classList.toggle('next', i === nextUp);
    });
  }

  if (typeof ResizeObserver === 'function') new ResizeObserver(layoutLabels).observe(frame);
  else window.addEventListener('resize', layoutLabels);
  // Label sizes change when the web fonts arrive.
  document.fonts?.ready?.then(layoutLabels).catch(() => {});
  layoutLabels();

  return {
    /** Moves the climber. With animate false it jumps there at once. */
    setHeight(metres, { animate = true } = {}) {
      height = Math.max(0, Number(metres) || 0);
      if (!animate) climber.classList.add('jump');
      place(climber, height);
      if (!animate) {
        void climber.offsetHeight; // apply the jump before transitions come back
        climber.classList.remove('jump');
      }
      layoutLabels();
    },

    /** Leaves a lit window at this height, coloured by rank. */
    mark(metres, rankKey) {
      const at = Math.max(0, Number(metres) || 0);
      // Windows at nearly the same height step sideways so each one stays visible.
      const crowd = placed.filter((other) => Math.abs(other - at) < 30).length;
      const side = crowd % 2 === 0 ? -1 : 1;
      const lit = make('span', `lit at-height rank-${rankKey}`);
      place(lit, at);
      lit.style.setProperty('--x', `${side * (13 + 9 * Math.floor(crowd / 2))}%`);
      marks.append(lit);
      placed.push(at);
    },

    /** Shows the costume's picture in the badge, or its first letter if there is no picture. */
    setCostume(id) {
      const name = costumeById(id)?.name ?? String(id ?? '');
      letter.textContent = name.charAt(0).toUpperCase() || '?';
      climber.querySelectorAll('img').forEach((img) => img.remove());
      climber.append(quietImage(costumeArt(id), 'climber-art'));
    },

    /** Clears the lit windows and puts the climber back on the street. */
    reset() {
      marks.replaceChildren();
      placed = [];
      this.setHeight(0, { animate: false });
    },
  };
}
