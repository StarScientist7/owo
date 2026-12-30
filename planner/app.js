// OWO Planner (web / iPhone version) - port of the Android app (github.com/StarScientist7/owo-planner).
// Everything stays on this device (localStorage). Works offline once opened (sw.js).
'use strict';
const VERSION = '1.1';

// ------------------------------------------------------------------ helpers
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  kids.forEach(k => e.append(k));
  return e;
}
const css = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const later = (ms, f) => setTimeout(f, ms);

const LS = {
  get(k, d) { try { const v = localStorage.getItem('owo-planner.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('owo-planner.' + k, JSON.stringify(v)); } catch (e) {} },
  has(k) { return localStorage.getItem('owo-planner.' + k) != null; },
};

// ------------------------------------------------------------------ dates (epoch days, like LocalDate.toEpochDay)
const DAY = 864e5;
const epochOf = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
const today = () => epochOf(new Date());
const dateOf = day => new Date(day * DAY);           // read with getUTC*
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const Fmt = {
  date(day) { const d = dateOf(day); return `${WD[d.getUTCDay()]}, ${d.getUTCDate()} ${MO[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
  short(day) {
    const d = dateOf(day);
    return `${d.getUTCDate()} ${MO[d.getUTCMonth()]}` + (d.getUTCFullYear() === new Date().getFullYear() ? '' : ` ${d.getUTCFullYear()}`);
  },
  left(day) {   // [text, overdue]
    const d = day - today();
    const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    if (d === 0) return ['Due today', false];
    if (d === 1) return ['Due tomorrow', false];
    if (d < 0) return [`${pl(-d, 'day')} overdue`, true];
    if (d < 14) return [`${pl(d, 'day')} left`, false];
    if (d < 60) return [`${pl(Math.floor(d / 7), 'week')} left`, false];
    if (d < 730) return [`${pl(Math.floor(d / 30), 'month')} left`, false];
    return [`${pl(Math.floor(d / 365), 'year')} left`, false];
  },
  ms(ms) { return epochOf(new Date(ms)); },
};
function plus(months, days = 0) { const n = new Date(); return epochOf(new Date(n.getFullYear(), n.getMonth() + months, n.getDate() + days)); }

const Rec = {
  names: ["Doesn't repeat", 'Daily', 'Weekly', 'Monthly'],
  adverb: ['', 'daily', 'weekly', 'monthly'],
  unit: ['', 'day', 'week', 'month'],
  now: ['', 'today', 'this week', 'this month'],
  cur(r) {
    const n = new Date();
    if (r === 1) return today();
    if (r === 2) return today() - (n.getDay() + 6) % 7;    // Monday of this week
    if (r === 3) return n.getFullYear() * 12 + n.getMonth();
    return -1;
  },
  prev: (r, p) => r === 2 ? p - 7 : p - 1,
};

// ------------------------------------------------------------------ goals
function makeGoal(o) {
  return Object.assign({ id: Date.now(), title: '', note: '', long: false, due: -1, steps: [], done: false, doneAt: 0,
    created: Date.now(), repeat: 0, period: -1, lastDone: -1, streak: 0, prevLastDone: -1, prevStreak: 0,
    scored: false, scoredPeriod: -1 }, o);
}
const G = {
  doneNow: g => g.repeat > 0 && g.lastDone === Rec.cur(g.repeat),
  streakNow(g) {
    if (!g.repeat) return 0;
    const c = Rec.cur(g.repeat);
    return g.lastDone === c || g.lastDone === Rec.prev(g.repeat, c) ? g.streak : 0;
  },
  rollover(g) {   // new day/week/month: untick the steps
    if (!g.repeat) return false;
    const c = Rec.cur(g.repeat);
    if (g.period === c) return false;
    g.period = c; g.steps.forEach(st => { st.d = false; st.c = false; });
    return true;
  },
  markDone(g) {
    g.prevLastDone = g.lastDone; g.prevStreak = g.streak;
    const c = Rec.cur(g.repeat);
    g.streak = g.lastDone === Rec.prev(g.repeat, c) ? g.streak + 1 : 1;
    g.lastDone = c;
  },
  unmarkDone(g) { g.lastDone = g.prevLastDone; g.streak = g.prevStreak; },
  progress(g) {
    if (g.done || G.doneNow(g)) return 1;
    if (!g.steps.length) return 0;
    return g.steps.filter(x => x.d).length / g.steps.length;
  },
};

function loadGoals() {
  const raw = localStorage.getItem('owo-planner.goals');
  if (raw == null) return [];
  try { return JSON.parse(raw).map(makeGoal); }
  catch (e) { localStorage.setItem('owo-planner.goals.broken-' + Date.now(), raw); return []; }   // never lose data
}
let goals = loadGoals();
const saveGoals = () => LS.set('goals', goals);

// ------------------------------------------------------------------ keepsake stats
const stats = {
  fresh: !LS.has('stats'),
  o: LS.get('stats', {}),
  earned: LS.get('earned', {}),
  get cheat() { return LS.get('cheat', false); },
  set cheat(v) { LS.set('cheat', v); },
  get: k => stats.o[k] || 0,
  inc(k, n = 1) { stats.o[k] = stats.get(k) + n; },
  max(k, v) { if (v > stats.get(k)) stats.o[k] = v; },
  has: id => stats.cheat || id in stats.earned,
  save() { LS.set('stats', stats.o); LS.set('earned', stats.earned); },
};

const KEEP = [
  ['seed', 'The Seed', 'Plant your first goal', 'created', 1,
    'M50,22 C68,36 70,66 50,78 C30,66 32,36 50,22 Z M50,38 L50,66'],
  ['feather', 'First Step', 'Tick off your first step', 'steps', 1,
    'M28,80 C30,52 48,28 76,20 C74,48 56,70 28,80 Z M28,80 L64,36 M44,60 L36,56 M52,51 L45,45 M58,43 L54,35'],
  ['sprout', 'Seedling', 'Finish your first goal', 'done', 1,
    'M50,82 L50,50 M50,62 C38,62 28,54 28,42 C40,42 50,50 50,62 M50,54 C50,42 60,32 74,32 C74,46 64,54 50,54 M32,82 L68,82'],
  ['ember', 'Ember', 'Keep a daily goal going 3 days in a row', 'bestDaily', 3,
    'M50,80 C38,80 32,70 36,60 C39,52 46,50 46,40 C46,36 44,33 42,30 C55,34 65,46 65,62 C65,73 58,80 50,80 Z ' +
    'M50,72 C46,72 44,68 45,64 C46,60 50,58 50,54 C54,57 56,62 55,66 C54,70 52,72 50,72 Z O62,28,1.6 O69,38,1.2'],
  ['lantern', 'Lantern', 'Finish a goal before 9 am', 'morning', 1,
    'O50,15,4 M50,19 L50,25 M38,25 L62,25 L62,30 L38,30 Z M40,30 L40,72 M60,30 L60,72 M36,72 L64,72 L64,78 L36,78 Z ' +
    'M50,63 C46,63 45,59 46,56 C47,53 50,52 50,47 C53,50 55,54 54,58 C54,61 52,63 50,63 Z'],
  ['crescent', 'Crescent', 'Finish a goal after 10 pm', 'night', 1,
    'M62,20 C40,22 26,38 26,54 C26,72 42,84 60,82 C68,81 74,78 78,72 C58,74 44,62 44,46 C44,34 52,25 62,20 Z O74,30,2 O82,46,1.5'],
  ['map', 'The Map', 'Break one goal into 5 or more steps', 'maxSteps', 5,
    'M20,30 L38,23 L62,31 L80,24 L80,72 L62,79 L38,71 L20,78 Z M38,23 L38,71 M62,31 L62,79 M47,46 L53,52 M53,46 L47,52'],
  ['quill', 'Quill', 'Write why it matters for 5 goals', 'notes', 5,
    'M28,66 L54,66 L52,82 L30,82 Z M44,62 L76,18 M76,18 C70,30 62,40 50,52 M76,18 C66,22 58,30 52,40'],
  ['flame', 'Flame', 'Keep a daily goal going 7 days in a row', 'bestDaily', 7,
    'M50,84 C34,84 27,72 31,59 C35,47 46,42 48,24 C61,34 71,48 69,63 C68,75 60,84 50,84 Z ' +
    'M50,76 C44,76 41,70 43,64 C45,58 50,57 50,50 C55,55 58,61 57,67 C56,72 54,76 50,76 Z'],
  ['hourglass', 'Hourglass', 'Finish a goal on or before its target date', 'early', 1,
    'M32,20 L68,20 M32,80 L68,80 M37,20 C37,40 50,42 50,50 C50,58 37,60 37,80 M63,20 C63,40 50,42 50,50 C50,58 63,60 63,80 M43,74 L57,74 L50,66 Z'],
  ['wind', 'Second Wind', 'Finish a goal even after it went overdue', 'comeback', 1,
    'M18,38 L58,38 C68,38 70,24 61,23 C56,23 54,27 55,30 M18,52 L72,52 C82,52 84,68 74,69 C69,69 67,65 68,62 M26,66 L50,66'],
  ['compass', 'Compass', 'Plan 3 long-term goals', 'longCreated', 3,
    'O50,50,30 M50,28 L56,50 L50,72 L44,50 Z O50,50,2 M50,12 L50,18 M50,82 L50,88 M12,50 L18,50 M82,50 L88,50'],
  ['sun', 'The Sun', 'Keep a weekly goal going 4 weeks in a row', 'bestWeekly', 4,
    'O50,50,15 M50,16 L50,26 M50,74 L50,84 M16,50 L26,50 M74,50 L84,50 M26,26 L33,33 M67,67 L74,74 M26,74 L33,67 M67,33 L74,26'],
  ['star', 'North Star', 'Finish 10 goals (repeating days count)', 'done', 10,
    'M50,14 L56,44 L86,50 L56,56 L50,86 L44,56 L14,50 L44,44 Z O50,50,3 M72,24 L76,20 M28,76 L24,80'],
  ['summit', 'Summit', 'Complete a long-term goal', 'longDone', 1,
    'M16,78 L40,36 L52,54 L62,42 L84,78 Z M33,48 L39,52 L46,47 M62,42 L62,24 L74,28 L62,32'],
  ['key', 'The Key', 'Tick off 50 steps', 'steps', 50,
    'O32,50,13 O32,50,4 M45,50 L82,50 M74,50 L74,62 M64,50 L64,59'],
  ['anchor', 'Anchor', 'Open your planner on 30 different days', 'days', 30,
    'O50,20,6 M50,26 L50,80 M36,36 L64,36 M24,58 C26,74 38,80 50,80 C62,80 74,74 76,58 M24,58 L20,65 M24,58 L31,62 M76,58 L80,65 M76,58 L69,62'],
  ['moon', 'Full Moon', 'Keep a monthly goal going 3 months in a row', 'bestMonthly', 3,
    'O50,50,30 O40,40,6 O60,58,8 O59,33,3 O37,62,3'],
  ['blaze', 'Blaze', 'Keep a daily goal going 30 days in a row', 'bestDaily', 30,
    'M50,86 C35,86 28,75 32,62 C36,50 46,45 48,30 C61,39 70,52 68,66 C67,78 60,86 50,86 Z ' +
    'M50,78 C44,78 41,72 43,66 C45,60 50,59 50,52 C55,57 58,63 57,69 C56,74 54,78 50,78 Z ' +
    'M26,42 L20,36 M74,42 L80,36 M50,20 L50,12 M34,28 L30,21 M66,28 L70,21'],
  ['laurel', 'Laurel', 'Finish 50 goals (repeating days count)', 'done', 50,
    'M46,84 C30,74 22,56 26,34 M27,44 C20,40 18,34 20,28 C26,32 28,38 27,44 M30,58 C22,56 18,50 18,44 C25,46 29,52 30,58 ' +
    'M37,70 C29,70 24,66 22,60 C29,60 34,64 37,70 M26,34 C22,28 24,22 28,18 C30,24 29,30 26,34 ' +
    'M54,84 C70,74 78,56 74,34 M73,44 C80,40 82,34 80,28 C74,32 72,38 73,44 M70,58 C78,56 82,50 82,44 C75,46 71,52 70,58 ' +
    'M63,70 C71,70 76,66 78,60 C71,60 66,64 63,70 M74,34 C78,28 76,22 72,18 C70,24 71,30 74,34'],
].map(([id, name, how, stat, target, d]) => ({ id, name, how, stat, target, parts: contours(d) }));

// developer code is stored only as a hash, so the public source never shows it
const CODE_HASH = '94bf4696517c459100331b6bd645f825dbc3ba7b8844289b0d6258735b6b1d29';
async function isCode(str) {
  if (!crypto.subtle) return false;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str.trim().toUpperCase()));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === CODE_HASH;
}

/** the app's tiny path language (M L C Q Z + "O cx,cy,r" circles) -> one SVG path string per contour */
function contours(d) {
  const t = d.match(/[MLCQZO]|-?[0-9.]+/g);
  const out = []; let i = 0, cmd = 'M', cur = '';
  const n = () => +t[i++];
  while (i < t.length) {
    if (/[A-Z]/.test(t[i])) { cmd = t[i++]; if (cmd === 'Z') { cur += 'Z'; continue; } }
    if (cmd === 'M') { if (cur) out.push(cur); const x = n(), y = n(); cur = `M${x},${y}`; cmd = 'L'; }
    else if (cmd === 'L') { const x = n(), y = n(); cur += `L${x},${y}`; }
    else if (cmd === 'C') { const a = [n(), n(), n(), n(), n(), n()]; cur += `C${a[0]},${a[1]} ${a[2]},${a[3]} ${a[4]},${a[5]}`; }
    else if (cmd === 'Q') { const a = [n(), n(), n(), n()]; cur += `Q${a[0]},${a[1]} ${a[2]},${a[3]}`; }
    else if (cmd === 'O') {
      if (cur) out.push(cur); cur = '';
      const x = n(), y = n(), r = n();
      out.push(`M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`);
    } else i++;
  }
  if (cur) out.push(cur);
  return out;
}

let gradN = 0;
/** fine-line keepsake drawing; reveal(ms) makes it draw itself */
function keepIcon(k, earned) {
  const svg = s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  let glow = null;
  if (earned) {
    const id = 'kg' + (++gradN);
    svg.append(s('defs', {}, s('radialGradient', { id }, s('stop', { offset: '0', 'stop-color': css('gold'), 'stop-opacity': '.30' }),
      s('stop', { offset: '1', 'stop-color': css('gold'), 'stop-opacity': '0' }))));
    glow = s('circle', { cx: 50, cy: 50, r: 50, fill: `url(#${id})` });
    svg.append(glow);
  }
  const paths = k.parts.map(d => s('path', { d, fill: 'none', stroke: earned ? css('gold') : css('muted'),
    'stroke-opacity': earned ? 1 : .38, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  paths.forEach(p => svg.append(p));
  svg.reveal = ms => requestAnimationFrame(() => {
    const ease = `cubic-bezier(.25,.7,.35,1)`;
    paths.forEach(p => {
      const L = p.getTotalLength() + 1;
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${ms}ms ${ease}`; p.style.strokeDashoffset = 0;
    });
    if (glow) { glow.style.opacity = 0; glow.getBoundingClientRect(); glow.style.transition = `opacity ${ms}ms ${ease}`; glow.style.opacity = 1; }
  });
  return svg;
}

// ------------------------------------------------------------------ ring + check dot
function ring(color, p, done, showText = true) {
  const C = 2 * Math.PI * 43;
  const svg = s('svg', { class: 'ring', viewBox: '0 0 100 100' });
  let shown = p, raf = 0;
  const track = s('circle', { cx: 50, cy: 50, r: 43, fill: 'none', 'stroke-width': 7 });
  const arc = s('circle', { cx: 50, cy: 50, r: 43, fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round',
    transform: 'rotate(-90 50 50)', 'stroke-dasharray': C });
  const txt = s('text', { x: 50, y: 50, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 25,
    'font-family': 'Sans', 'font-weight': 500 });
  const fill = s('circle', { cx: 50, cy: 50, r: 46.5 });
  const tick = s('path', { d: 'M32,51 L45,63 L69,38', fill: 'none', 'stroke-width': 6.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  function draw() {
    svg.replaceChildren();
    if (done) {
      fill.setAttribute('fill', color); tick.setAttribute('stroke', css('card'));
      svg.append(fill, tick); return;
    }
    track.setAttribute('stroke', color); track.setAttribute('stroke-opacity', .18);
    arc.setAttribute('stroke', color);
    arc.setAttribute('stroke-dashoffset', C * (1 - shown));
    arc.style.display = shown > 0.002 ? '' : 'none';
    txt.setAttribute('fill', css('ink')); txt.textContent = Math.round(shown * 100) + '%';
    svg.append(track, arc); if (showText) svg.append(txt);
  }
  svg.set = (to, animate) => {
    cancelAnimationFrame(raf);
    if (!animate) { shown = to; draw(); return; }
    const from = shown, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 750);
      shown = from + (to - from) * (1 - Math.pow(1 - k, 3.2)); draw();
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  svg.finish = c => {
    color = c; done = true; draw();
    svg.classList.remove('pop'); svg.getBoundingClientRect(); svg.classList.add('pop');
  };
  draw();
  return svg;
}

function dot(color, checked) {
  const svg = s('svg', { class: 'dot', viewBox: '0 0 22 22' });
  svg.set = (v, animate) => {
    svg.replaceChildren(v
      ? s('g', {}, s('circle', { cx: 11, cy: 11, r: 10.2, fill: color }),
          s('path', { d: 'M6.6,11.2 L9.9,14.3 L15.6,8.1', fill: 'none', stroke: css('card'), 'stroke-width': 1.9,
            'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
      : s('circle', { cx: 11, cy: 11, r: 9.4, fill: 'none', stroke: css('muted'), 'stroke-opacity': .6, 'stroke-width': 1.6 }));
    if (animate) { svg.classList.remove('pop'); svg.getBoundingClientRect(); svg.classList.add('pop'); }
  };
  svg.set(checked, false);
  return svg;
}

// ------------------------------------------------------------------ sound (Web Audio: quiet when the iPhone is on silent)
const Sound = {
  ctx: null, buf: {},
  get on() { return LS.get('sound', true); },
  set on(v) { LS.set('sound', v); },
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    this.ctx = new AC();
    for (const n of ['tick', 'untick', 'add', 'complete', 'daily', 'keepsake', 'delete', 'undo'])
      fetch(`sounds/${n}.mp3`).then(r => r.arrayBuffer())
        .then(a => new Promise((ok, no) => this.ctx.decodeAudioData(a, ok, no)))
        .then(b => { this.buf[n] = b; }).catch(() => {});
  },
  play(n, vol = 1) {
    if (!this.on || !this.ctx || !this.buf[n]) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = this.buf[n]; g.gain.value = vol;
    src.connect(g).connect(this.ctx.destination); src.start();
  },
};
for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, () => Sound.unlock(), { capture: true });

// ------------------------------------------------------------------ app state
let tab = LS.get('tab', 0);
let expanded = -1;
const revealQ = []; let revealing = false;
const col = document.getElementById('col');
let list, summary, greet, dateLbl, segBtns, segPill;

function seedStats() {
  for (const g of goals) {
    stats.inc('created'); if (g.long) stats.inc('longCreated');
    g.steps.filter(x => x.d).forEach(x => { x.c = true; stats.inc('steps'); });
    if (g.done) { g.scored = true; stats.inc('done'); if (g.long) stats.inc('longDone'); }
    if (g.repeat > 0 && g.lastDone >= 0) { g.scoredPeriod = g.lastDone; stats.inc('done'); }
    bestStreak(g);
  }
  maxes(); saveGoals(); stats.save();
}
function bestStreak(g) { const k = [null, 'bestDaily', 'bestWeekly', 'bestMonthly'][g.repeat]; if (k) stats.max(k, g.streak); }
function countDay() { const t = today(); if (stats.o.lastActive !== t) { stats.o.lastActive = t; stats.inc('days'); stats.save(); } }
function maxes() {
  stats.max('maxSteps', Math.max(0, ...goals.map(g => g.steps.length)));
  stats.max('notes', goals.filter(g => g.note.trim()).length);
}
function clockStats() {
  const hr = new Date().getHours();
  if (hr >= 4 && hr <= 8) stats.inc('morning');
  if (hr >= 22 || hr < 4) stats.inc('night');
}
function award(delay = 0) {
  const now = Date.now();
  const fresh = KEEP.filter(k => !(k.id in stats.earned) && stats.get(k.stat) >= k.target);
  fresh.forEach(k => { stats.earned[k.id] = now; });
  stats.save();
  if (!fresh.length) return;
  revealQ.push(...fresh);
  later(delay, nextReveal);
  if (tab === 3) render();
}

// ------------------------------------------------------------------ layout
function bindDate() {
  const n = new Date();
  dateLbl.textContent = `${WDL[n.getDay()]} · ${n.getDate()} ${MOL[n.getMonth()]}`.toUpperCase();
}
function bindGreeting() {
  const hr = new Date().getHours();
  const hello = hr < 5 ? 'Still up' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const name = LS.get('name', '') || '';
  greet.replaceChildren(name ? `${hello},` : `${hello}.`);
  if (name) greet.append(h('br'), h('em', { text: name + '.' }));
}

function build() {
  dateLbl = h('div', { class: 'caps' });
  col.append(h('div', { class: 'top' }, dateLbl, h('button', { class: 'ibtn', 'aria-label': 'About', onclick: about, text: 'i' })));
  greet = h('h1', { class: 'greet', onclick: () => askName(false) });
  summary = h('div', { class: 'summary' });
  col.append(greet, summary);
  bindDate(); bindGreeting();
  buildOwo();
  installHint();
  segPill = h('div', { class: 'pill' });
  segBtns = [0, 1, 2, 3].map(i => h('button', { onclick: () => selectTab(i) }));
  col.append(h('div', { class: 'seg' }, segPill, h('div', { class: 'row' }, segBtns)));
  list = h('div', { id: 'list' });
  col.append(list);
  document.getElementById('fab').onclick = newGoal;
  placePill();
}

// ------------------------------------------------------------------ OWO, the scholar (owo.js)
let owo = null, stage = null, lastTouch = Date.now(), lastFact = Date.now();
/** the right part of an element's last line of text, as a floor for OWO to stand on */
function lastLine(el) {
  const rg = document.createRange(); rg.selectNodeContents(el);
  const rs = [...rg.getClientRects()].filter(q => q.width > 0);
  return rs[rs.length - 1];
}
function buildOwo() {
  stage = h('canvas', { class: 'owo-stage', 'aria-hidden': 'true' });
  col.append(stage);
  owo = Owo(stage);
  const ibtn = col.querySelector('.ibtn');
  const rel = q => { const b = stage.getBoundingClientRect(); return { left: q.left - b.left, right: q.right - b.left, top: q.top - b.top, bottom: q.bottom - b.top }; };
  const fit = () => {   // the stage covers the header, plus room below for a long speech bubble (taps pass through)
    const top = col.getBoundingClientRect().top, sb = summary.getBoundingClientRect().bottom;
    stage.style.height = Math.ceil(sb - top + 120) + 'px';
  };
  owo.scene(() => {
    fit();
    const right = rel(summary.getBoundingClientRect()).right, fl = [];
    const g = lastLine(greet), s = lastLine(summary), d = lastLine(dateLbl);
    if (g) { const q = rel(g); fl.push({ left: q.right + 10, right, bottom: q.bottom - 6 }); }
    if (s) { const q = rel(s); fl.push({ left: q.right + 10, right, bottom: q.bottom - 2 }); }
    if (d && rel(d).top > 34) { const q = rel(d), i = rel(ibtn.getBoundingClientRect()); fl.push({ left: q.right + 10, right: i.left - 8, bottom: q.bottom }); }
    return fl;
  }, () => rel(ibtn.getBoundingClientRect()),
  () => [greet, summary, dateLbl].flatMap(e => { const rg = document.createRange(); rg.selectNodeContents(e); return [...rg.getClientRects()].map(rel); }));
  owo.hasStreak = () => goals.some(g => g.repeat > 0 && G.streakNow(g) > 0);
  owo.talk = t => { if (t) owo.say(t); };
  if (document.fonts) document.fonts.ready.then(() => owo.kick());
  later(700, () => owo.enter());
  if (LS.has('name')) later(2200, hello);
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { lastTouch = Date.now(); }, true);
  setInterval(() => {   // now and then, when you've been idle a while, a true fact
    const now = Date.now();
    if (document.visibilityState !== 'visible' || document.querySelector('.sheet, .reveal')) return;
    if (now - lastTouch > 30e3 && now - lastFact > 75e3) { lastFact = now; owo.say(OwoLines.fact()); }
  }, 5000);
}
/** what he says when you open Planner */
function hello() {
  if (!owo || document.querySelector('.sheet')) return;
  const hr = new Date().getHours(), name = LS.get('name', '') || '';
  if (!goals.length) owo.say(OwoLines.none());
  else if (hr >= 22 || hr < 5) owo.say(OwoLines.late(name));
  else if (hr < 12) owo.say(OwoLines.morning(name));
  else if (hr >= 18) owo.say(OwoLines.evening(name));
}
const owoSay = (what, line) => { if (owo) { owo.react(what); owo.say(line); } };

/** iPhone in Safari (not yet on the home screen): show how to install */
function installHint() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone || LS.get('hintGone', false)) return;
  const card = h('div', { class: 'hint' },
    h('div', { style: 'flex:1' }, h('div', { class: 'caps', text: 'PUT IT ON YOUR HOME SCREEN' }),
      'Tap Share ', h('b', { text: '⎙' }), ' in Safari, then ', h('b', { text: 'Add to Home Screen' }),
      '. Planner then opens full-screen and works offline.'),
    h('button', { class: 'x', 'aria-label': 'Hide', text: '✕', onclick: () => { LS.set('hintGone', true); card.remove(); } }));
  col.append(card);
}

function placePill() {
  segPill.style.transform = `translateX(${tab * 100}%)`;
  segBtns.forEach((b, i) => b.classList.toggle('on', i === tab));
}
function selectTab(i) {
  if (i === tab) return;
  tab = i; expanded = -1; Sound.play('tick', .35);
  LS.set('tab', i); placePill();
  list.classList.add('out');
  later(110, () => {
    render();
    list.classList.remove('out'); list.classList.add('in');
    list.getBoundingClientRect();
    list.classList.remove('in');
  });
}

// ------------------------------------------------------------------ list
function render() {
  list.replaceChildren();
  if (tab === 3) { list.append(keepsakesView()); refreshCounts(); return; }
  const key = g => g.repeat === 0 ? 1 : G.doneNow(g) ? 2 : 0;
  const items = tab === 2
    ? goals.filter(g => g.done).sort((a, b) => b.doneAt - a.doneAt)
    : goals.filter(g => !g.done && g.long === (tab === 1)).sort((a, b) =>
        key(a) - key(b) || (a.due < 0 ? Infinity : a.due) - (b.due < 0 ? Infinity : b.due) || a.created - b.created);
  if (!items.length) list.append(emptyView());
  items.forEach(g => list.append(card(g)));
  refreshCounts();
}

function refreshCounts() {
  const sh = goals.filter(g => !g.done && !g.long).length;
  const lo = goals.filter(g => !g.done && g.long).length;
  const dn = goals.filter(g => g.done).length;
  [['Short', sh], ['Long', lo], ['Done', dn], ['Keepsakes', 0]].forEach(([n, c], i) => {
    segBtns[i].replaceChildren(n);
    if (c > 0) segBtns[i].append(h('span', { text: `  ${c}` }));
  });
  const act = sh + lo;
  summary.textContent = act === 0 && dn === 0 ? 'A blank page. Start with one small goal.'
    : act === 0 ? `Everything's finished — ${dn} completed. Plant a new one?`
    : `${act} ${act === 1 ? 'goal' : 'goals'} in motion · ${dn} completed`;
}

function emptyView() {
  const color = css(['sage', 'clay', 'gold'][tab]);
  const [a, b] = [
    ['No short-term goals yet.', 'Things for the next days or weeks. Tap + to add one.'],
    ['No long-term goals yet.', 'The big ones — months or years away. Tap + to begin.'],
    ['Finished goals rest here.', 'Every one of them is a small victory.'],
  ][tab];
  return h('div', { class: 'empty' }, ring(color, .7, false, false), h('div', { class: 'a', text: a }), h('div', { class: 'b', text: b }));
}

function newGoal() {
  editor(null, tab === 1, g => {
    goals.push(g); saveGoals(); Sound.play('add');
    stats.inc('created'); if (g.long) stats.inc('longCreated'); maxes(); award(500);
    const want = g.long ? 1 : 0;
    if (tab !== want) selectTab(want); else render();
    showBar(`Added “${g.title}”`);
    owoSay('add', OwoLines.add(g.title));
  });
}

let bar = null;
function showBar(msg, undo) {
  if (bar) bar.remove();
  const b = h('div', { class: 'bar' }, h('div', { class: 'm', text: msg }),
    undo && h('button', { text: 'UNDO', onclick: () => { undo(); hideBar(b); Sound.play('undo'); } }));
  document.body.append(b); bar = b;
  b.getBoundingClientRect(); b.classList.add('show');
  later(4000, () => hideBar(b));
}
function hideBar(b) {
  if (!b.isConnected) return;
  b.classList.remove('show');
  later(240, () => { b.remove(); if (bar === b) bar = null; });
}

// ------------------------------------------------------------------ card
function card(g) {
  const accent = css(g.long ? 'clay' : 'sage');
  const acc = g.done || G.doneNow(g) ? css('gold') : accent;
  const el = h('div', { class: 'card' });
  const rg = ring(acc, G.progress(g), g.done || G.doneNow(g));
  const meta = h('div', { class: 'meta' });
  const inner = h('div');
  const detail = h('div', { class: 'detail' }, inner);
  let countLbl = null, completeBtn = null;

  const kind = (g.long ? 'LONG-TERM' : 'SHORT-TERM') + (g.repeat > 0 ? '  ·  ' + Rec.adverb[g.repeat].toUpperCase() : '');
  el.append(h('div', { class: 'head', onclick: toggle }, rg,
    h('div', { class: 'txt' }, h('div', { class: 'caps', style: `color:${css(g.long ? 'clay-t' : 'sage-t')}`, text: kind }),
      h('div', { class: 'title', text: g.title }), meta)), detail);

  if (g.repeat > 0) {
    const st = G.streakNow(g);
    meta.textContent = (G.doneNow(g) ? `Done ${Rec.now[g.repeat]}` : `Repeats ${Rec.adverb[g.repeat]}`) +
      (st > 0 ? `  ·  🔥 ${st}-${Rec.unit[g.repeat]} streak` : '');
  } else if (g.done) meta.textContent = `Completed ${Fmt.short(Fmt.ms(g.doneAt))}`;
  else if (g.due < 0) meta.textContent = 'No target date';
  else { const [t, late] = Fmt.left(g.due); meta.textContent = `${t} · ${Fmt.short(g.due)}`; meta.classList.toggle('late', late); }

  if (g.id === expanded) { buildDetail(); detail.classList.add('open'); }

  function toggle() {
    if (expanded === g.id) { expanded = -1; detail.classList.remove('open'); return; }
    list.querySelectorAll('.detail.open').forEach(d => d.classList.remove('open'));
    expanded = g.id; buildDetail();
    detail.getBoundingClientRect(); detail.classList.add('open');
  }

  function updateCount() {
    if (countLbl) countLbl.textContent = g.steps.length ? `${g.steps.filter(x => x.d).length} of ${g.steps.length}` : 'none yet';
  }

  function buildDetail(focusAdd = false) {
    inner.replaceChildren(h('div', { class: 'rule' }));
    if (g.note.trim()) inner.append(h('div', { class: 'note', text: g.note }));
    if (g.steps.length || !g.done) {
      countLbl = h('span', { class: 'n' });
      inner.append(h('div', { class: 'shdr' }, h('span', { class: 'caps', text: 'STEPS' }), countLbl));
      updateCount();
    }
    for (const st of g.steps) {
      const dt = dot(accent, st.d);
      const row = h('div', { class: 'step' + (st.d ? ' done' : '') }, dt, h('span', { class: 't', text: st.t }));
      row.onclick = () => {
        st.d = !st.d;
        Sound.play(st.d ? 'tick' : 'untick');
        if (st.d && !st.c) { st.c = true; stats.inc('steps'); award(400); }
        saveGoals();
        dt.set(st.d, true); row.classList.toggle('done', st.d); buzz();
        rg.set(G.progress(g), true); updateCount();
        if (st.d) owoSay('step', OwoLines.step(g.steps.filter(x => !x.d).length));
        if (!g.done && g.steps.every(x => x.d) && completeBtn) {
          completeBtn.classList.add('nudge'); later(180, () => completeBtn.classList.remove('nudge'));
        }
      };
      inner.append(row);
    }
    if (!g.done) {
      const add = h('input', { class: 'addstep', placeholder: '+  Add a step', enterkeyhint: 'done', autocapitalize: 'sentences' });
      add.onkeydown = e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const t = add.value.trim();
        if (!t) return;
        g.steps.push({ t, d: false, c: false }); saveGoals(); maxes(); award(300); Sound.play('add');
        rg.set(G.progress(g), true); buildDetail(true);
      };
      inner.append(add);
      if (focusAdd) add.focus();
    }
    const off = g.done || G.doneNow(g);
    const label = g.repeat > 0 && G.doneNow(g) ? 'Not done yet' : g.repeat > 0 ? `Done ${Rec.now[g.repeat]}` : g.done ? 'Reopen' : 'Mark complete';
    completeBtn = h('button', { class: 'cbtn' + (off ? ' off' : ''), style: off ? '' : `background:${css(g.done || G.doneNow(g) ? 'gold-t' : g.long ? 'clay-t' : 'sage-t')}`, text: label, onclick: () => {
      if (g.repeat > 0 && G.doneNow(g)) { G.unmarkDone(g); saveGoals(); buzz(); render(); }
      else if (g.repeat > 0) completeRepeat();
      else if (g.done) reopen();
      else complete();
    } });
    inner.append(h('div', { class: 'actions' },
      !g.done && h('button', { class: 'ghost', text: 'Edit', onclick: edit }),
      h('button', { class: 'ghost', text: 'Delete', onclick: del }),
      h('span', { class: 'sp' }), completeBtn));
  }

  function leave(then) {
    el.classList.add('leaving');
    later(260, () => { expanded = -1; then(); render(); });
  }
  function complete() {
    g.done = true; g.doneAt = Date.now();
    if (!g.scored) {
      g.scored = true; stats.inc('done'); clockStats();
      if (g.long) stats.inc('longDone');
      if (g.due >= 0) stats.inc(today() <= g.due ? 'early' : 'comeback');
    }
    saveGoals(); award(1100); buzz(20); Sound.play('complete');
    owoSay('done', OwoLines.done(g.title, LS.get('name', '') || ''));
    rg.finish(css('gold'));
    later(650, () => leave(() => showBar(`Completed “${g.title}” — well done`, () => { g.done = false; g.doneAt = 0; saveGoals(); render(); })));
  }
  function completeRepeat() {
    G.markDone(g);
    if (g.scoredPeriod !== g.lastDone) { g.scoredPeriod = g.lastDone; stats.inc('done'); clockStats(); }
    bestStreak(g);
    saveGoals(); award(1100); buzz(20); Sound.play('daily');
    owoSay('streak', OwoLines.streak(g.streak, Rec.unit[g.repeat]));
    rg.finish(css('gold'));
    later(650, () => {
      expanded = -1; render();
      showBar(`Done ${Rec.now[g.repeat]}  ·  🔥 ${g.streak}-${Rec.unit[g.repeat]} streak`, () => { G.unmarkDone(g); saveGoals(); render(); });
    });
  }
  function reopen() { g.done = false; g.doneAt = 0; saveGoals(); buzz(); leave(() => showBar(`Reopened “${g.title}”`)); }
  function del() {
    const idx = goals.indexOf(g);
    goals.splice(idx, 1); saveGoals(); buzz(); Sound.play('delete');
    if (owo) owo.say(OwoLines.deleted());
    leave(() => showBar(`Deleted “${g.title}”`, () => { goals.splice(Math.min(idx, goals.length), 0, g); saveGoals(); render(); }));
  }
  function edit() {
    editor(g, g.long, () => {
      saveGoals(); maxes(); award(500);
      const want = g.long ? 1 : 0;
      if (tab !== want) selectTab(want); else render();
    });
  }
  return el;
}

// ------------------------------------------------------------------ sheets
const vv = window.visualViewport;
if (vv) {   // keep sheets above the iPhone keyboard
  const fit = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
}
// while a sheet is open, Tab stays inside the top one
const sheets = [];
function hold() {
  const top = sheets.at(-1);
  for (const e of document.body.children) if (!e.matches('script, .scrim, .bar, .reveal')) e.inert = !!top && e !== top;
}
function sheet({ center = false, dismissable = true } = {}) {
  const scrim = h('div', { class: 'scrim' });
  const box = h('div', { class: 'sheet' + (center ? ' center' : ''), role: 'dialog' }, h('div', { class: 'handle' }));
  document.body.append(scrim, box); sheets.push(box); hold();
  const close = () => {
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    const i = sheets.indexOf(box); if (i >= 0) sheets.splice(i, 1); hold();
    scrim.classList.remove('show'); box.classList.remove('show');
    later(320, () => { scrim.remove(); box.remove(); });
  };
  if (dismissable) scrim.onclick = close;
  requestAnimationFrame(() => { scrim.classList.add('show'); box.classList.add('show'); });
  return { box, close };
}
const pbtn = (t, fill, click) => h('button', { class: 'pbtn' + (fill ? ' fill' : ''), text: t, onclick: click });
function shake(e) { e.classList.remove('shake'); e.getBoundingClientRect(); e.classList.add('shake'); buzz(); }

function askName(first) {
  const { box, close } = sheet({ dismissable: !first });
  const field = h('input', { class: 'field serif', style: 'font-size:19px', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: 20,
    autocapitalize: 'words', autocomplete: 'given-name', enterkeyhint: 'done' });
  field.value = LS.get('name', '') || '';
  const done = () => {
    LS.set('name', field.value.trim()); bindGreeting(); buzz(); close();
    if (first) later(900, () => { const n = (LS.get('name', '') || '').split(' ')[0].slice(0, 12); if (owo) owo.say(n ? `welcome, ${n}! I'm OWO ✨` : "welcome! I'm OWO ✨"); });
    greet.animate([{ opacity: 0 }, { opacity: 1 }], 500);
  };
  field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(); } };
  if (first) { const pc = h('canvas', { class: 'owo-portrait', 'aria-label': 'OWO, the scholar, waving hello' }); box.append(pc); Owo(pc, true); }
  box.append(h('div', { class: 'h1', text: first ? 'Welcome.' : 'Your name' }),
    h('div', { class: 'sub', style: 'margin-bottom:18px', text: 'What should I call you?' }), field,
    h('div', { style: 'height:10px' }), pbtn('Continue', true, done),
    first && h('button', { class: 'pbtn', style: 'border:0;color:var(--muted);font-size:14px', text: 'Skip',
      onclick: () => { field.value = ''; done(); } }));
  if (!first) field.focus();
}

// ------------------------------------------------------------------ editor
function editor(orig, startLong, onSave) {
  let long = orig ? orig.long : startLong;
  let due = orig ? orig.due : -1;
  let repeat = orig ? orig.repeat : 0;
  const steps = orig ? orig.steps.map(x => ({ t: x.t, d: x.d, c: x.c })) : [];
  const { box, close } = sheet();
  const accent = () => css(long ? 'clay' : 'sage'), words = () => css(long ? 'clay-t' : 'sage-t');   // words need the darker shade

  const title = h('input', { class: 'field serif', style: 'font-size:17px', placeholder: 'What do you want to achieve?',
    autocapitalize: 'sentences', enterkeyhint: 'next' });
  title.value = orig ? orig.title : '';
  const note = h('textarea', { class: 'field', rows: 2, placeholder: 'A line to remind future you', autocapitalize: 'sentences' });
  note.value = orig ? orig.note : '';
  const terms = h('div', { class: 'terms' });
  const repeatChips = h('div', { class: 'chips' });
  const dueLbl = h('div', { class: 'due' });
  const dueClear = h('button', { text: 'Clear', onclick: () => { due = -1; refreshDue(); } });
  const chips = h('div', { class: 'chips' });
  const dateBox = h('div', {}, h('div', { class: 'sec' }, h('span', { class: 'caps', text: 'TARGET DATE' }), dueClear), dueLbl, chips);
  const stepsBox = h('div');
  const stepIn = h('input', { class: 'field', placeholder: 'Break it into a step', autocapitalize: 'sentences', enterkeyhint: 'done' });
  stepIn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addStep(); } };
  const sec = t => h('div', { class: 'sec' }, h('span', { class: 'caps', text: t }));

  box.append(
    h('div', { class: 'ehead' }, h('div', { class: 'h1', text: orig ? 'Edit goal' : 'New goal' }), h('button', { text: 'Cancel', onclick: close })),
    h('div', { class: 'sub', style: 'font-size:15px;margin-top:0', text: 'Small steps, steady hands.' }),
    sec('KIND'), terms, sec('GOAL'), title, sec('WHY IT MATTERS  ·  OPTIONAL'), note, sec('REPEAT'), repeatChips,
    dateBox, sec('STEPS'), stepsBox,
    h('div', { class: 'addrow' }, stepIn, h('button', { class: 'plus', 'aria-label': 'Add step', text: '+', onclick: addStep })),
    h('button', { class: 'pbtn fill', style: 'margin-top:28px;padding:16px 0;font-size:16px', text: orig ? 'Save changes' : 'Save goal', onclick: save }));

  function chip(t, on, click) {
    return h('button', { class: 'chip', style: on ? `background:${words()};border-color:${words()};color:var(--card)` : '', text: t, onclick: click });
  }
  function refreshTerm() {
    terms.replaceChildren(...[[false, 'Short-term', 'Days to weeks'], [true, 'Long-term', 'Months to years']].map(([isLong, n, sub]) => {
      const on = long === isLong, a = css(isLong ? 'clay' : 'sage');
      return h('button', { class: 'term', style: on ? `background:color-mix(in srgb, ${a} 14%, transparent);border-color:${a}` : '',
        onclick: () => { long = isLong; buzz(); refreshTerm(); refreshDue(); refreshRepeat(); refreshSteps(); } },
        h('b', { style: on ? `color:${css(isLong ? 'clay-t' : 'sage-t')}` : '', text: n }), h('small', { text: sub }));
    }));
  }
  function refreshDue() {
    dueLbl.textContent = due < 0 ? "No date — that's okay" : `${Fmt.date(due)}  ·  ${Fmt.left(due)[0].toLowerCase()}`;
    dueLbl.style.color = due < 0 ? 'var(--muted)' : '';
    dueClear.style.visibility = due < 0 ? 'hidden' : '';
    const presets = !long ? [['1 week', plus(0, 7)], ['2 weeks', plus(0, 14)], ['1 month', plus(1)]]
                          : [['3 months', plus(3)], ['6 months', plus(6)], ['1 year', plus(12)]];
    chips.replaceChildren(...presets.map(([t, day]) => chip(t, due === day, () => { due = day; refreshDue(); })));
    // "Pick a date…": a see-through date input over the chip opens the phone's own date wheel
    const pick = h('input', { type: 'date', 'aria-label': 'Pick a date' });
    const d0 = dateOf(due >= 0 ? due : plus(0, 7));
    pick.value = d0.toISOString().slice(0, 10);
    pick.onchange = () => { if (pick.value) { const [y, m, d] = pick.value.split('-').map(Number); due = Math.round(Date.UTC(y, m - 1, d) / DAY); refreshDue(); } };
    const pc = chip('Pick a date…', false, () => { try { pick.showPicker(); } catch (e) {} });
    pc.append(pick);
    chips.append(pc);
  }
  function refreshRepeat() {
    repeatChips.replaceChildren(...Rec.names.map((n, i) => chip(n, repeat === i, () => { repeat = i; buzz(); refreshRepeat(); })));
    dateBox.style.display = repeat > 0 ? 'none' : '';   // a repeating goal has no finish line
  }
  function refreshSteps() {
    stepsBox.replaceChildren(...steps.map((x, i) => h('div', { class: 'erow' },
      h('i', { style: `background:${accent()}` }), h('span', { text: x.t, style: x.d ? 'color:var(--muted)' : '' }),
      h('button', { 'aria-label': 'Remove step', text: '✕', onclick: () => { steps.splice(i, 1); refreshSteps(); } }))));
  }
  function addStep() {
    const t = stepIn.value.trim();
    if (!t) return;
    steps.push({ t, d: false, c: false }); stepIn.value = ''; refreshSteps();
  }
  function save() {
    if (stepIn.value.trim()) addStep();
    const t = title.value.trim();
    if (!t) {
      title.placeholder = 'Give it a name first';
      title.classList.add('needname'); shake(title); return;
    }
    const n = note.value.trim(), d = repeat > 0 ? -1 : due;
    let g;
    if (!orig) g = makeGoal({ title: t, note: n, long, due: d, steps });
    else {
      g = orig;
      Object.assign(g, { title: t, note: n, long, due: d });
      if (g.repeat !== repeat) Object.assign(g, { lastDone: -1, streak: 0, prevLastDone: -1, prevStreak: 0 });
      g.steps = steps;
    }
    g.repeat = repeat; g.period = Rec.cur(repeat);
    close(); onSave(g);
  }
  refreshTerm(); refreshDue(); refreshRepeat(); refreshSteps();
  if (!orig) later(330, () => title.focus());
}

// ------------------------------------------------------------------ keepsakes
function keepsakesView() {
  const got = KEEP.filter(k => stats.has(k.id)).length;
  const fill = h('i');
  const sorted = [...KEEP].sort((a, b) => (stats.has(a.id) ? 0 : 1) - (stats.has(b.id) ? 0 : 1));
  const box = h('div', {},
    h('div', { class: 'khead' }, h('b', { text: got }), ` of ${KEEP.length} collected`),
    h('div', { class: 'kbar' }, fill),
    h('div', { class: 'sub', style: 'font-size:14px;margin-top:10px', text: "Discipline leaves keepsakes behind. Tap one to see how it's earned." }),
    h('div', { class: 'kgrid' }, sorted.map(tile)));
  requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.transform = `scaleX(${got / KEEP.length})`; }));
  return box;
}
function tile(k) {
  const on = stats.has(k.id);
  const v = Math.min(stats.get(k.stat), k.target);
  return h('button', { class: 'tile' + (on ? ' on' : ''), onclick: () => keepDetail(k) }, keepIcon(k, on),
    h('div', { class: 'nm', text: k.name }),
    h('div', { class: 'caps', text: on ? 'EARNED' : k.target > 1 ? `${v} / ${k.target}` : 'LOCKED' }));
}
function keepDetail(k) {
  const { box, close } = sheet({ center: true });
  const on = stats.has(k.id);
  const icon = keepIcon(k, on);
  icon.style.cssText = 'width:130px;height:130px';
  box.append(icon, h('div', { class: 'h1', style: 'margin-top:10px', text: k.name }), h('div', { class: 'sub', style: 'margin-top:6px', text: k.how }));
  if (on) {
    const at = stats.earned[k.id];
    box.append(h('div', { class: 'caps', style: 'color:var(--gold-t);margin-top:16px', text: at ? 'EARNED  ·  ' + Fmt.date(Fmt.ms(at)).toUpperCase() : 'EARNED' }));
  } else {
    const v = Math.min(stats.get(k.stat), k.target);
    box.append(h('div', { class: 'kbar', style: 'margin-top:20px;background:color-mix(in srgb, var(--muted) 18%, transparent)' },
      h('i', { style: `transform:scaleX(${v / k.target})` })), h('div', { class: 'caps', style: 'margin-top:8px', text: `${v} OF ${k.target}` }));
  }
  box.append(h('div', { style: 'height:14px' }), pbtn('Close', false, close));
  if (on) icon.reveal(1100);
}
function nextReveal() {
  if (revealing) return;
  const k = revealQ.shift();
  if (!k) return;
  revealing = true;
  showReveal('NEW KEEPSAKE', k, k.name, k.how);
}
function showReveal(kicker, k, title, sub) {
  const icon = keepIcon(k, true);
  const ov = h('div', { class: 'reveal' }, h('div', { class: 'caps', style: 'color:var(--gold-t);font-size:12px', text: kicker }), icon,
    h('div', { class: 'h1', text: title }), h('div', { class: 'sub', text: sub }),
    pbtn('Keep it', true, () => {
      ov.classList.remove('show');
      later(250, () => { ov.remove(); revealing = false; if (tab === 3) render(); nextReveal(); if (!revealing) owoSay('keep', OwoLines.keep(title)); });
    }));
  document.body.append(ov);
  requestAnimationFrame(() => ov.classList.add('show'));
  buzz(30); Sound.play('keepsake');
  icon.reveal(1600);
}

// ------------------------------------------------------------------ about / developer / support
function about() {
  const { box, close } = sheet({ center: true });
  const rg = ring(css('sage'), .75, false, false);
  rg.style.cssText = 'width:60px;height:60px';
  let taps = 0;
  const ver = h('button', { class: 'caps', style: 'padding:6px 10px', text: `VERSION ${VERSION} · WEB` + (stats.cheat ? '  ·  DEVELOPER' : ''),
    onclick: () => { if (++taps === 7) { close(); later(330, devCode); } } });
  const snd = h('span');
  const bindSnd = () => { snd.textContent = Sound.on ? 'On  ·  quiet when the phone is on silent' : 'Off'; snd.style.color = Sound.on ? 'var(--sage-t)' : 'var(--muted)'; };
  bindSnd();
  const row = (k, v) => h('div', { class: 'arow' }, h('span', { class: 'caps', text: k }), typeof v === 'string' ? h('span', { text: v }) : v);
  box.append(rg, h('div', { class: 'h1', style: 'margin-top:12px', text: 'OWO Planner' }), ver,
    h('div', { class: 'sub', style: 'margin-top:6px', text: 'Small steps, steady hands.' }),
    h('p', { style: 'font-size:14.5px;line-height:1.45;margin:16px 0 14px;color:color-mix(in srgb, var(--ink) 80%, transparent)',
      text: 'Plan short-term and long-term goals, break them into steps, keep your streaks alive, and collect keepsakes for your discipline. Your goals stay on this phone.' }),
    row('PART OF', h('a', { href: '../', text: 'The OWO apps' })),
    row('FONTS', 'Noto Serif Display & Lato (SIL Open Font Licence)'),
    row('SOURCE', h('a', { href: 'https://github.com/StarScientist7/owo-planner', target: '_blank', rel: 'noopener', text: 'github.com/StarScientist7/owo-planner' })),
    h('button', { class: 'arow', onclick: () => { Sound.on = !Sound.on; bindSnd(); buzz(); Sound.play('tick'); } }, h('span', { class: 'caps', text: 'SOUNDS' }), snd),
    h('div', { style: 'height:8px' }),
    pbtn('Support OWO ♥', true, () => { close(); later(330, supportSheet); }),
    pbtn('Change my name', false, () => { close(); later(330, () => askName(false)); }),
    pbtn('Close', true, close));
}

/** developer code: unlock every keepsake (enter again to go back to the real ones) */
function devCode() {
  const { box, close } = sheet();
  const f = h('input', { class: 'field', type: 'password', placeholder: 'Code', autocomplete: 'off', enterkeyhint: 'go',
    style: 'text-align:center;letter-spacing:.2em;font-weight:500;font-size:18px' });
  const go = async () => {
    if (!(await isCode(f.value))) { shake(f); return; }
    close();
    stats.cheat = !stats.cheat;
    render();
    if (stats.cheat) { revealing = true; showReveal('DEVELOPER MODE', KEEP.find(k => k.id === 'laurel'), `All ${KEEP.length} keepsakes`, 'Unlocked. Flex responsibly, STAR.'); }
    else showBar('Developer mode off — back to your real keepsakes');
  };
  f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  box.append(h('div', { class: 'h1', style: 'font-size:28px', text: 'Developer' }),
    h('div', { class: 'sub', style: 'margin-bottom:16px', text: stats.cheat ? 'Enter the code again to switch it off.' : 'Enter the code.' }),
    f, h('div', { style: 'height:6px' }), pbtn('Unlock', true, go));
  f.focus();
}

function supportSheet() {
  const { box } = sheet({ center: true });
  const url = 'https://starscientist7.github.io/owo/';
  box.append(h('div', { class: 'h1', style: 'color:var(--clay)', text: '♥' }), h('div', { class: 'h1', text: 'Support OWO' }),
    h('p', { style: 'font-size:15px;line-height:1.45;margin:10px 0 0;color:color-mix(in srgb, var(--ink) 80%, transparent)',
      text: 'OWO apps are free, with no ads, made by one person. A worldwide tip jar is on its way ☕ Until then, the kindest tip is free: share OWO with a friend.' }),
    pbtn('Share OWO', true, () => {
      if (navigator.share) navigator.share({ title: 'OWO apps', url }).catch(() => {});
      else (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => showBar('Link copied ✓'), () => showBar(url));
    }));
}

// ------------------------------------------------------------------ start
goals.forEach(G.rollover); saveGoals();
if (stats.fresh) seedStats();
countDay();
build();
render();
if (!LS.has('name')) later(350, () => askName(true));
later(600, () => award());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (goals.map(G.rollover).some(Boolean)) saveGoals();   // new day while it sat in the background
  countDay(); award(); bindDate(); bindGreeting();
  if (expanded === -1 && !document.querySelector('.sheet')) render();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
