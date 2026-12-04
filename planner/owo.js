'use strict';
// OWO, the scholar: Planner's little mascot, ported from the Android app (Owo.kt + OwoLines.kt).
// Two round "O" eyes, a "w" mouth, round gold reading glasses and a pencil behind his ear.
// Drawn on a canvas in code, no images, never makes a sound.
//   • stage: a see-through canvas over the header. His floors are measured from the REAL text
//     (after the greeting's last line, after the summary, between the date and the (i)).
//   • portrait: a still OWO in the welcome sheet who waves hello.

// ------------------------------------------------------------------ what he says (true facts only)
const OwoLines = (() => {
  const pick = (...s) => s[Math.floor(Math.random() * s.length)];
  const cut = (t, n) => { t = t.trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/[ ,.]+$/, '') + '…'; };
  const first = name => cut((name || '').trim().split(' ')[0] || '', 12);
  const hi = (name, s) => first(name) ? `${s}, ${first(name)}` : s;
  const FACTS = [
    'in a UCL study, a new habit took about 66 days on average to stick.',
    'reviewing over several days beats cramming the night before.',
    'sleep helps your brain hold on to what you learned that day.',
    'the Pomodoro technique works in 25-minute blocks with short breaks.',
    '“kaizen” is Japanese for steady improvement through small changes.',
    'some bamboo can grow almost a metre in a single day.',
    "a seed's very first root is called the radicle.",
    "Leonardo da Vinci's surviving notebooks fill thousands of pages.",
    "Edison's team tested thousands of materials for the light bulb filament.",
    'the first Harry Potter book was turned down by a dozen publishers.',
    'the Great Wall of China was built over many centuries, bit by bit.',
    "your brain uses about a fifth of your body's energy.",
    'a marathon is 42.195 km, run one step at a time.',
    'Everest climbers rest at camps on the way up to get used to the altitude.',
    'breaking a big task into small steps makes it easier to start.',
    'writing a task down frees your mind from having to remember it.',
    'short walks can help you think more creatively.',
    'the oldest known written stories are over 4,000 years old.',
  ];
  return {
    step: left => left === 0 ? pick('all steps done! tap Complete ✨', 'every step ticked. finish it!')
      : left === 1 ? pick('one step to go!', 'almost there: one left')
      : pick('one step closer ✓', `nice! ${left} to go`, 'tick! keep going', 'progress ✓'),
    add: t => pick(`new goal: “${cut(t, 22)}”. let's go!`, `“${cut(t, 22)}”, noted ✍`, "a fresh page. you've got this"),
    done: (t, name) => pick(`you did it! “${cut(t, 22)}” ✨`, `${hi(name, 'well done')}! 🎉`, 'goal complete. proud of you ✨'),
    streak: (n, unit) => n <= 1 ? pick('day one! every streak starts here 🔥', 'the first spark 🔥')
      : pick(`${n} ${unit}s in a row 🔥`, `streak: ${n} ${unit}s. keep it warm 🔥`, `${n} and counting 🔥`),
    keep: t => pick(`a new keepsake: ${t} ✨`, `${t} is yours now ✨`, `look! you earned ${t}`),
    deleted: () => pick("gone. tap UNDO if you didn't mean it", 'cleared away'),
    morning: name => pick(hi(name, 'good morning') + ' ☀', "a fresh day. what's the first step?", hi(name, 'morning') + '! one small step today?'),
    evening: name => pick(hi(name, 'good evening'), 'how did today go?', 'one more step before bed?'),
    late: name => pick('still up? rest counts too 🌙', hi(name, 'go to sleep') + ' 🌙', 'big plans? sleep on them 🌙'),
    none: () => pick('a blank page! tap + for your first goal', 'no goals yet. start small: tap +'),
    tap: () => pick('hi!', 'plotting something?', 'OWO at your service!', 'one step at a time', 'o w o'),
    wake: () => pick('I was NOT asleep 👀', 'huh? I was just resting my eyes', 'five more pages…'),
    drop: () => pick('wheee!', 'whoa, careful!', 'my glasses!', 'again! again!'),
    fact: () => 'did you know? ' + FACTS[Math.floor(Math.random() * FACTS.length)],
  };
})();

// ------------------------------------------------------------------ colours (follow the page's light/dark look)
const OwoPal = (() => {
  const o = {};
  const read = () => {
    const st = getComputedStyle(document.documentElement), v = n => st.getPropertyValue('--' + n).trim();
    o.dark = matchMedia('(prefers-color-scheme: dark)').matches;
    for (const n of ['ink', 'card', 'muted', 'sage', 'clay', 'gold']) o[n] = v(n);
  };
  read(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', read);
  return o;
})();
function owoA(col, a) {   // '#rrggbb' + alpha -> rgba()
  const n = parseInt(col.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

// ------------------------------------------------------------------ OWO himself
function Owo(cv, portrait = false) {
  const c = cv.getContext('2d');
  const moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { PI, sin, cos, abs } = Math;
  const rnd = Math.random, pickOf = a => a[Math.floor(rnd() * a.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const P = OwoPal;
  const body = 13, r = body;
  const SIZE = 56;                                   // portrait design size
  let W = 0, H = 0, k = 1;

  // ---- scene ----
  let floorsOf = null, hideOf = null, avoidOf = null;
  const me = { hasStreak: () => false, talk: null };
  me.scene = (floors, hide, avoid = () => []) => { floorsOf = floors; hideOf = hide; avoidOf = avoid; };
  const floors = () => (floorsOf ? floorsOf() : []).filter(f => f.right - f.left >= body * 3.2);

  // ---- speech ----
  let speech = '', speechT = -1, speechDur = 0, lines = null;
  me.say = text => {
    if (portrait || !onStage || !text || !text.trim()) return;
    speech = text; speechT = 0; lines = null;
    speechDur = clamp(2.4 + text.length * 0.055, 2.8, 6.5);
    if (!moving) setTimeout(() => { speech = ''; speechT = -1; kick(); }, speechDur * 1000);
    kick();
  };

  // ---- where he is ----
  let x = -1, gy = -1, target = -1, floor = 0, face = -1;
  let onStage = !moving || portrait;
  let clock = 0, last = 0;
  let hopT = -1, hx0 = 0, hy0 = 0, hx1 = 0, hy1 = 0, hopTo_ = 0, hopDur = 0.6;
  let nextBlink = 2, blinkT = -1, nextGlance = 3, look = 0, lookTo = 0, lookDown = 0, nextStroll = 6;
  let jumpT = -1, waveT = -1, nodT = -1;
  let pressed = false, dragging = false, downX = 0, downY = 0;
  let dragX = 0, dragG = 0, swing = 0, lastDragX = 0;
  let fallT = -1, fx0 = 0, fg0 = 0, fx1 = 0, fg1 = 0, fallFloor = 0, fallDur = 0.4, landT = -1;

  // ---- acts ----
  let act = '', actT = 0, actReady = false, nextAct = portrait ? 1e9 : 9;
  const bits = []; let bitEvery = 0, count = 0, propX = 0;
  const Bit = (bx, glyph, color, life, rise, dy = 0) => ({ x: bx, glyph, color, life, rise, dy, t: 0 });

  const wide = () => W / k;
  const cur = () => { const f = floors(); return f[floor] || f[0]; };
  const lo = () => (cur() ? cur().left : 0) + body * 1.5;
  const hi = () => (cur() ? cur().right : wide()) - body * 1.5;

  me.wave = () => { if (moving) { waveT = 0; kick(); } };

  /** on opening: he hops down from behind the (i) onto the first floor that fits him */
  me.enter = () => {
    if (!moving || portrait) { onStage = true; place(); kick(); return; }
    if (onStage) return;
    const f = floors()[0];
    if (!f) { setTimeout(me.enter, 800); return; }   // layout not ready yet
    const h = hideOf && hideOf();
    onStage = true; floor = 0; face = -1;
    if (!h) { place(); kick(); return; }
    x = (h.left + h.right) / 2; gy = h.bottom - 2;
    hx0 = x; hy0 = gy; hopTo_ = 0;
    hx1 = clamp(f.left + (f.right - f.left) * (0.5 + rnd() * 0.3), f.left + body * 1.5, f.right - body * 1.5);
    hy1 = f.bottom; hopDur = 0.75; hopT = 0;
    kick();
  };
  function place() {
    if (portrait) return;
    const f = floors()[0]; if (!f) return;
    floor = 0; gy = f.bottom; x = (lo() + hi()) / 2; target = x;
  }

  // ---------------------------------------------------------------- reactions (called by Planner)
  me.react = what => {
    if (!onStage || portrait || !moving) return;
    if (what === 'step') { if (!act || act === 'write') { nodT = 0; bits.push(Bit(x + body * 0.8, '✓', P.sage, 1.0, 14)); } }
    else if (what === 'add') { endAct(); waveT = 0; }
    else if (what === 'done' || what === 'keep') { endAct(); jumpT = 0; startAct('cheer'); }
    else if (what === 'streak') { endAct(); jumpT = 0; startAct('cheer'); bits.push(Bit(x, '🔥', P.clay, 1.3, 20)); }
    kick();
  };

  // ---------------------------------------------------------------- touch: tap him, or pick him up and drop him
  const local = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const near = (px, py) => !document.querySelector('.sheet, .reveal') && onStage && moving && !portrait && gy >= 0 && hopT < 0 && fallT < 0 &&
    abs(px - x) < r * 2.2 && abs(py - (gy - r * 1.3)) < r * 2.2;
  if (!portrait) {
    document.addEventListener('touchstart', e => {           // stop the page scrolling / the greeting opening
      const t = e.touches[0], b = cv.getBoundingClientRect();
      if (t && near(t.clientX - b.left, t.clientY - b.top)) e.preventDefault();
    }, { passive: false, capture: true });
    document.addEventListener('pointerdown', e => {
      const [px, py] = local(e);
      if (!near(px, py)) return;
      pressed = true; downX = px; downY = py; e.preventDefault(); e.stopPropagation();
    }, true);
    addEventListener('pointermove', e => {
      if (!pressed) return;
      const [px, py] = local(e);
      if (!dragging && Math.hypot(px - downX, py - downY) > 8) {
        dragging = true; endAct(); jumpT = -1; waveT = -1; lastDragX = x;
      }
      if (dragging) { holdAt(px, py); kick(); }
    }, true);
    const up = e => {
      if (!pressed) return;
      if (dragging) drop();
      else {
        const wasNapping = act === 'nap';
        endAct(); jumpT = 0; waveT = wasNapping ? -1 : 0;
        if (wasNapping) bits.push(Bit(x, '!', P.clay, 0.9, 12));
        face = rnd() < 0.5 ? -1 : 1; kick();
        if (me.talk) me.talk(wasNapping ? OwoLines.wake() : rnd() < 1 / 3 ? OwoLines.tap() : '');
      }
      pressed = false;
      const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };   // the tap was his, not the greeting's
      addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', eat, true), 400);
      e.preventDefault();
    };
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', () => { if (dragging) drop(); pressed = false; }, true);
  }
  function holdAt(fx, fy) {
    dragX = clamp(fx, r * 1.3, W - r * 1.3);
    dragG = clamp(fy + r * 2.2, r * 2.4, H + r * 0.5);
  }
  function drop() {
    dragging = false; pressed = false;
    const fl = floors();
    if (!fl.length) { x = dragX; gy = dragG; target = x; return; }
    const cost = f => {
      const out = dragX < f.left ? f.left - dragX : dragX > f.right ? dragX - f.right : 0;
      const below = f.bottom - dragG;
      return out + (below >= -r ? below * 0.6 : -below * 2);
    };
    let i = 0; fl.forEach((f, j) => { if (cost(f) < cost(fl[i])) i = j; });
    const f = fl[i];
    fx0 = dragX; fg0 = dragG;
    fx1 = clamp(dragX, f.left + r * 1.5, f.right - r * 1.5); fg1 = f.bottom;
    fallFloor = i;
    fallDur = clamp(0.18 + Math.sqrt(abs(fg1 - fg0) / 300), 0.18, 0.6);
    fallT = 0; kick();
    if (rnd() < 1 / 3 && me.talk) me.talk(OwoLines.drop());
  }

  // ---------------------------------------------------------------- the frame loop (only while the page is visible)
  let ticking = false;
  function kick() { if (!ticking) { ticking = true; last = 0; requestAnimationFrame(frame); } }
  me.kick = kick;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(); });
  function frame() {
    const now = performance.now();
    ticking = false;
    if (!cv.isConnected || document.visibilityState !== 'visible') return;
    if (moving) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now; step(dt);
    }
    draw();
    if (moving) { ticking = true; requestAnimationFrame(frame); }
  }

  // ---------------------------------------------------------------- life
  function step(dt) {
    clock += dt;
    const napping = act === 'nap' && actReady;
    nextBlink -= dt;
    if (nextBlink <= 0 && !napping) { blinkT = 0; nextBlink = 2.5 + rnd() * 2.5; if (rnd() < 0.2) nextBlink = 0.35; }
    if (blinkT >= 0) { blinkT += dt; if (blinkT > 0.16) blinkT = -1; }
    nextGlance -= dt;
    if (nextGlance <= 0 && !act) { lookTo = pickOf([-1, -0.5, 0, 0, 0.5, 1]); lookDown = 0; nextGlance = 1.5 + rnd() * 3; }
    look += (lookTo - look) * Math.min(1, dt * 6);
    bits.forEach(b => { b.t += dt; });
    for (let i = bits.length - 1; i >= 0; i--) if (bits[i].t > bits[i].life) bits.splice(i, 1);
    if (jumpT >= 0) { jumpT += dt; if (jumpT > 0.45) jumpT = -1; }
    if (waveT >= 0) { waveT += dt; if (waveT > 1.1) waveT = -1; }
    if (nodT >= 0) { nodT += dt; if (nodT > 0.5) nodT = -1; }
    if (speechT >= 0) { speechT += dt; if (speechT > speechDur) { speechT = -1; speech = ''; } }
    if (portrait || !onStage) return;

    if (landT >= 0) { landT += dt; if (landT > 0.3) landT = -1; }
    if (dragging) { swing += ((lastDragX - dragX) * 0.9 - swing) * Math.min(1, dt * 8); lastDragX = dragX; lookTo = 0; return; }
    if (fallT >= 0) {
      fallT += dt / fallDur;
      if (fallT >= 1) { fallT = -1; x = fx1; gy = fg1; floor = fallFloor; target = x; landT = 0; swing = 0; nextStroll = 3; }
      return;
    }
    if (hopT >= 0) {
      hopT += dt / hopDur;
      if (hopT >= 1) { hopT = -1; x = hx1; gy = hy1; floor = hopTo_; target = x; hopDur = 0.6; landT = 0; }
      return;
    }
    const fl = floors();
    if (!fl.length) return;
    if (floor >= fl.length) { hopTo(nearest(fl)); return; }
    // his floor moved under him (e.g. the name changed): hop to the nearest one that fits
    const here = fl[floor];
    if (x < here.left + body * 0.5 || x > here.right - body * 0.5 || abs(gy - here.bottom) > body * 0.6) { endAct(); hopTo(nearest(fl)); return; }
    gy = here.bottom;
    if (target > hi() + 1 && x <= hi() + 1) target = hi();
    if (target < lo() - 1 && x >= lo() - 1) target = lo();
    if (x > hi() + body && !act && abs(target - x) < 1) target = hi();

    if (!act && abs(target - x) < 1 && jumpT < 0) {
      nextAct -= dt;
      if (nextAct <= 0) {
        const h = new Date().getHours();
        const pool = ['write', 'garden', 'climb', 'read'];
        if (me.hasStreak()) pool.push('ember', 'ember');
        if (h >= 22 || h < 5) pool.push('nap', 'nap');
        startAct(pickOf(pool));
      }
    }
    if (act) runAct(dt);

    if (!act && abs(target - x) < 1) {
      nextStroll -= dt;
      if (nextStroll <= 0) {
        nextStroll = 6 + rnd() * 8;
        if (fl.length > 1 && rnd() < 0.35) hopTo((floor + 1) % fl.length);
        else target = lo() + rnd() * Math.max(0, hi() - lo());
      }
    }
    const dx = target - x;
    if (abs(dx) >= 1) { face = dx < 0 ? -1 : 1; if (!act) lookTo = face; x += clamp(dx, -32 * dt, 32 * dt); }
  }
  function nearest(fl) {
    let best = 0, bc = Infinity;
    fl.forEach((f, i) => { const dx = x < f.left ? f.left - x : x > f.right ? x - f.right : 0; const cst = dx + abs(f.bottom - gy); if (cst < bc) { bc = cst; best = i; } });
    return best;
  }
  function hopTo(n) {
    const f = floors()[n]; if (!f) return;
    hx0 = x; hy0 = gy; hopTo_ = n;
    hx1 = f.left + body * 1.5 + rnd() * Math.max(0, f.right - f.left - body * 3);
    hy1 = f.bottom; hopT = 0;
    face = hx1 < x ? -1 : 1; lookTo = face;
  }

  // ---------------------------------------------------------------- acts
  me.doAct = a => {
    if (!onStage || portrait || !moving) return;
    endAct(); if (a === 'hop') { if (hopT < 0) hopTo((floor + 1) % Math.max(1, floors().length)); } else startAct(a); kick();
  };
  function startAct(a) {
    act = a; actT = 0; bitEvery = 0.2; actReady = true; count = 0;
    if (a === 'garden' || a === 'climb' || a === 'ember') {   // a prop beside him: make room on whichever side has more
      const room = a === 'climb' ? 50 : 40;
      const leftRoom = x - lo(), rightRoom = hi() - x;
      if (leftRoom >= room || leftRoom >= rightRoom) { target = leftRoom >= room ? x : Math.min(hi(), lo() + room); face = -1; }
      else { target = rightRoom >= room ? x : Math.max(lo(), hi() - room); face = 1; }
      actReady = false;
    }
  }
  function endAct() { act = ''; actReady = false; nextAct = 8 + rnd() * 7; lookDown = 0; }
  function runAct(dt) {
    if (!actReady) {
      if (abs(target - x) < 1) {
        actReady = true;
        const side = x - lo() >= hi() - x ? -1 : 1;
        face = side; propX = x + side * body * (act === 'climb' ? 2.6 : 2.2);
      } else return;
    }
    actT += dt; bitEvery -= dt;
    switch (act) {
      case 'write':
        lookTo = 0; lookDown = 1;
        if (actT > 0.6 && bitEvery <= 0 && count < 3) { bitEvery = 1.1; count++; bits.push(Bit(x + body * 1.2, '✓', P.sage, 1.3, 16, -body * 0.2)); }
        if (actT > 4.4) endAct(); break;
      case 'garden':
        lookTo = face; lookDown = 0.6;
        if (actT >= 0.4 && actT <= 1.9 && bitEvery <= 0) { bitEvery = 0.18; bits.push(Bit(propX + (rnd() - 0.5) * body * 0.5, '·', P.sage, 0.45, -10, -body * 0.2)); }
        if (actT > 3.6 && count === 0) { count = 1; lookDown = 0; }
        if (actT > 5.2) endAct(); break;
      case 'climb':
        lookTo = face;
        if (actT > 3.2 && count === 0) { count = 1; jumpT = 0; bits.push(Bit(propX, '✦', P.gold, 0.9, 18, -body * 1.6)); }
        if (actT > 4.8) endAct(); break;
      case 'read':
        lookTo = 0; lookDown = 1;
        if (actT > 5.4) endAct(); break;
      case 'ember':
        lookTo = face; lookDown = 0.5;
        if (bitEvery <= 0) { bitEvery = 0.4; bits.push(Bit(propX + (rnd() - 0.5) * body * 0.4, '·', P.gold, 0.9, 22, body * 1.2)); }
        if (actT > 5.2) endAct(); break;
      case 'nap':
        if (bitEvery <= 0) { bitEvery = 0.9; bits.push(Bit(x + body * 0.7, pickOf(['z', 'Z', 'z']), P.muted, 2.2, 30)); }
        if (actT > 9) endAct(); break;
      case 'cheer':
        if (bitEvery <= 0 && actT < 0.8) { bitEvery = 0.12; bits.push(Bit(x + (rnd() - 0.5) * body * 3, '✦', pickOf([P.gold, P.clay, P.sage]), 0.9, 22)); }
        if (actT > 1.4) endAct(); break;
    }
  }

  // ---------------------------------------------------------------- drawing helpers
  const cream = () => P.dark ? '#F4EEE4' : '#FFFCF5';
  const INK = '#2B2724';
  const oval = (l, t, rr, b) => { c.beginPath(); c.ellipse((l + rr) / 2, (t + b) / 2, abs(rr - l) / 2, abs(b - t) / 2, 0, 0, 2 * PI); };
  const circle = (cx, cy, rad) => { c.beginPath(); c.arc(cx, cy, rad, 0, 2 * PI); };
  const line = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const rrect = (l, t, rr, b, rad) => {
    c.beginPath(); rad = Math.min(rad, (rr - l) / 2, (b - t) / 2);
    c.moveTo(l + rad, t); c.arcTo(rr, t, rr, b, rad); c.arcTo(rr, b, l, b, rad); c.arcTo(l, b, l, t, rad); c.arcTo(l, t, rr, t, rad); c.closePath();
  };
  const fill = col => { c.fillStyle = col; c.fill(); };
  const stroke = (col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const rotAt = (deg, px, py) => { c.translate(px, py); c.rotate(deg * PI / 180); c.translate(-px, -py); };
  const scaleAt = (sx, sy, px, py) => { c.translate(px, py); c.scale(sx, sy); c.translate(-px, -py); };

  function resize() {
    const dpr = devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w !== W || h !== H || cv.width !== Math.round(w * dpr)) {
      W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (portrait) { x = wide() / 2; target = x; }
      else if (onStage && gy < 0) place();
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    k = portrait ? H / SIZE : 1;
  }

  function draw() {
    resize();
    c.clearRect(0, 0, W, H);
    if (!onStage) return;
    if (!portrait && gy < 0) { place(); if (gy < 0) return; }
    c.save(); c.scale(k, k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const hd = !dragging && fallT < 0 && hideOf && hideOf();
    if (hd) {   // he slips out from behind the (i)
      c.beginPath(); c.rect(0, 0, W, H);
      c.arc((hd.left + hd.right) / 2, (hd.top + hd.bottom) / 2, (hd.right - hd.left) / 2 + 1.5, 0, 2 * PI);
      c.clip('evenodd');
    }
    const hopping = hopT >= 0;
    const walking = !hopping && abs(target - x) >= 1;
    let cxBase = x, ground = portrait ? H / k - 5 : gy, lift = 0;
    const held = dragging;
    if (held) { cxBase = dragX; ground = dragG; }
    if (fallT >= 0) { const t = fallT * fallT; cxBase = fx0 + (fx1 - fx0) * fallT; ground = fg0 + (fg1 - fg0) * t; }
    if (hopping) { const t = hopT; cxBase = hx0 + (hx1 - hx0) * t; ground = hy0 + (hy1 - hy0) * t; lift = sin(PI * t) * 16; }
    const hop = jumpT >= 0 ? sin(PI * jumpT / 0.45) * 12 : 0;
    const bob = walking ? abs(sin(clock * 9)) * 1.8 : 0;
    const napping = act === 'nap' && actReady;
    const breathe = !moving || walking ? 0 : napping ? sin(clock * 1.3) * 0.06 : sin(clock * 2.4) * 0.035;
    const nod = nodT >= 0 ? sin(PI * nodT / 0.5) * 2 : 0;
    const cx = cxBase;
    const cy = ground - 4 - r - hop - bob - lift;
    const airborne = held || fallT >= 0;

    // floating bits (ticks, z's, sparkles, water drops, sparks) behind him
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const b of bits) {
      const f = b.t / b.life;
      const zz = b.glyph === 'z' || b.glyph === 'Z';
      const size = zz ? 11 + 5 * f : b.glyph === '·' ? 18 : 12 + 4 * f;
      c.font = `500 ${size}px Sans, system-ui, sans-serif`;
      c.fillStyle = owoA(b.color, f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85);
      const drift = zz ? f * 14 : b.glyph === '·' ? 0 : sin(b.t * 5) * 4;
      c.fillText(b.glyph, b.x + drift, cy - r * 0.7 - f * b.rise + b.dy);
    }
    if (actReady && !airborne) {
      if (act === 'garden') drawPot(ground);
      else if (act === 'climb') drawSteps(ground);
      else if (act === 'ember') drawEmber(ground);
    }
    if (!airborne) {   // shadow
      const sw = r * Math.max(0.4, 0.95 - (hop + lift) / 40);
      oval(cx - sw, ground - 2.2, cx + sw, ground + 1.8); fill(`rgba(0,0,0,${P.dark ? 0.45 : 0.12})`);
    }
    // feet
    const stp = walking ? sin(clock * 9) * 2.5 : 0;
    [-1, 1].forEach((side, i) => {
      const fx = cx + side * r * 0.45 + (i === 0 ? stp : -stp);
      const up = airborne ? -1.5 + (held ? sin(clock * 8 + i * 2) * 1.6 : 0)
        : hop > 0 || lift > 0 ? (hop + lift) * 0.7
        : walking && (i === 0) === (stp > 0) ? abs(stp) * 0.6 : 0;
      const fy = ground - 3.2 - up;
      oval(fx - 4, fy - 2.6, fx + 4, fy + 2.6); fill(P.dark ? '#5A524A' : '#4A3F37');
    });

    c.save();
    if (held) rotAt(clamp(swing * 0.6, -28, 28) + sin(clock * 5) * 3, cx, cy - r);
    if (napping) rotAt(6, cx, ground);                                    // head drooping over the book
    if (landT >= 0) { const q = sin(PI * landT / 0.3) * 0.16; scaleAt(1 + q, 1 - q, cx, ground); }
    scaleAt(1 - breathe * 0.6, 1 + breathe, cx, cy + r);
    c.translate(0, nod);

    drawPencil(cx, cy);                                                   // behind his head: only the end pokes out
    oval(cx - r * 1.08, cy - r, cx + r * 1.08, cy + r); fill(cream());
    if (!P.dark) stroke('rgba(0,0,0,0.2)', 1.2);

    // face
    const fx = cx + look * r * 0.22 + face * r * 0.06;
    const ey = cy - r * 0.1 + lookDown * r * 0.08;
    const eo = r * 0.38, er = r * 0.22;
    const happy = act === 'cheer' || (act === 'garden' && count === 1) || (act === 'climb' && count === 1) || (act === 'ember' && actReady);
    const shut = napping && !airborne;
    for (const side of [-1, 1]) {
      const ex = fx + side * eo;
      c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 1.7;
      if (airborne) { circle(ex, ey, er * 1.1); c.stroke(); circle(ex, ey, er * 0.3); c.fill(); }
      else if (happy) { c.beginPath(); c.ellipse(ex, ey + er * 0.3, er, er * 0.9, 0, 200 * PI / 180, 340 * PI / 180); c.stroke(); }
      else if (shut) line(ex - er, ey + er * 0.2, ex + er, ey + er * 0.2);
      else if (blinkT >= 0) line(ex - er, ey, ex + er, ey);
      else { circle(ex, ey, er); c.stroke(); circle(ex + look * er * 0.35, ey + er * (0.1 + 0.3 * lookDown), er * 0.45); c.fill(); }
    }
    drawGlasses(cx, fx, ey, eo, er);
    for (const side of [-1, 1]) { oval(fx + side * r * 0.78 - 2.6, ey + r * 0.3, fx + side * r * 0.78 + 2.6, ey + r * 0.48); fill(owoA(P.clay, happy ? 0.5 : 0.32)); }
    // mouth
    c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 1.6;
    const my = cy + r * 0.4;
    const talking = speechT >= 0 && speechT <= Math.min(3, 0.35 + speech.length * 0.045) && Math.floor(speechT * 8) % 2 === 0;
    if (airborne) { circle(fx, my + r * 0.08, r * 0.12); c.stroke(); }
    else if (talking && !shut) { oval(fx - r * 0.15, my - r * 0.02, fx + r * 0.15, my + r * 0.24); c.fill(); }
    else if (shut) { circle(fx, my + r * 0.06, r * 0.07); c.stroke(); }
    else {
      const mw = r * 0.24, mh = r * (hop > 4 || act === 'cheer' ? 0.24 : 0.15);
      c.beginPath(); c.moveTo(fx - mw, my); c.lineTo(fx - mw / 2, my + mh); c.lineTo(fx, my); c.lineTo(fx + mw / 2, my + mh); c.lineTo(fx + mw, my); c.stroke();
    }

    if (airborne) { arm(cx, cy, -1, 0.9 + sin(clock * 9) * 0.3); arm(cx, cy, 1, 0.9 + sin(clock * 9 + 2) * 0.3); }
    else if (waveT >= 0) arm(cx, cy, face, (45 + 28 * sin(waveT * 14)) * PI / 180);
    else if (act === 'cheer') { arm(cx, cy, -1, 1.2 + 0.2 * sin(actT * 16)); arm(cx, cy, 1, 1.2 + 0.2 * sin(actT * 16 + 1)); }
    else if (act === 'write') drawNotebook(cx, cy);
    else if (act === 'read' || napping) drawBook(cx, cy, napping);
    else if (act === 'garden' && actReady) drawCan(cx, cy);
    else if (act === 'ember' && actReady) arm(cx, cy, face, 0.2 + sin(clock * 3) * 0.08);   // warming a hand
    else if (act === 'climb' && actReady && actT < 3.2) arm(cx, cy, face, 0.15 + abs(sin(actT * 6)) * 0.5);
    c.restore();
    c.restore();
    if (speechT >= 0 && speech && !portrait) drawSpeech(cx, cy);
  }

  /** round gold reading glasses; the side arms run to the edge of his head, never past it */
  function drawGlasses(bodyX, fx, ey, eo, er) {
    c.strokeStyle = P.gold; c.lineWidth = 1.3;
    const gr = er * 1.55;
    for (const s of [-1, 1]) { circle(fx + s * eo, ey, gr); c.stroke(); }
    line(fx - eo + gr, ey - er * 0.2, fx + eo - gr, ey - er * 0.2);
    const leftEdge = bodyX - r, rightEdge = bodyX + r;
    if (fx - eo - gr > leftEdge + 1) line(fx - eo - gr, ey - er * 0.3, leftEdge, ey - er * 0.55);
    if (fx + eo + gr < rightEdge - 1) line(fx + eo + gr, ey - er * 0.3, rightEdge, ey - er * 0.55);
  }
  /** a pencil tucked behind his ear */
  function drawPencil(cx, cy) {
    const px = cx + r * 0.62, py = cy - r * 0.62, len = r * 1.3, w = r * 0.2;
    c.save(); rotAt(-50, px, py);
    c.fillStyle = P.gold; c.fillRect(px - len / 2, py - w / 2, len, w);
    rrect(px + len / 2 - w * 0.2, py - w / 2, px + len / 2 + w * 0.9, py + w / 2, w * 0.3); fill(P.clay);   // eraser
    c.beginPath(); c.moveTo(px - len / 2, py - w / 2); c.lineTo(px - len / 2 - w * 1.1, py); c.lineTo(px - len / 2, py + w / 2); c.closePath(); fill('#E8D7B8');
    circle(px - len / 2 - w * 0.95, py, w * 0.16); fill(INK);   // lead
    c.restore();
  }
  function arm(cx, cy, side, a) {
    const len = r * 0.85, sx = cx + side * r * 0.92, sy = cy + r * 0.38;
    const ex = sx + side * cos(a) * len, ey = sy - sin(a) * len;
    c.strokeStyle = cream(); c.lineWidth = 3.4; line(sx, sy, ex, ey);
    circle(ex, ey, 2.8); fill(cream());
    if (!P.dark) stroke('rgba(0,0,0,0.2)', 1);
  }
  function hand(sx, sy, ex, ey) {
    c.strokeStyle = cream(); c.lineWidth = 3.2; line(sx, sy, ex, ey);
    circle(ex, ey, 2.6); fill(cream());
  }
  /** a tiny notebook held in front, one hand scribbling with a pencil */
  function drawNotebook(cx, cy) {
    const up = Math.min(1, actT / 0.3);
    const nx = cx, ny = cy + r * 0.85 - up * r * 0.15;
    rrect(nx - r * 0.75, ny - r * 0.45, nx + r * 0.75, ny + r * 0.42, 2); fill(P.clay);
    const L = nx - r * 0.75 + 1.6, T = ny - r * 0.45 + 1.6, Rr = nx + r * 0.75 - 1.6, B = ny + r * 0.42 - 1.6;
    c.fillStyle = '#FFFCF7'; c.fillRect(L, T, Rr - L, B - T);
    c.strokeStyle = owoA('#8C8279', 0.7); c.lineWidth = 0.8;
    const ph = clamp(((actT - 0.4) % 1.1) / 1.1, 0, 1);
    const lines_ = clamp(Math.floor((actT - 0.4) / 1.1), 0, 3);
    for (let i = 0; i < 3; i++) {
      const y = T + (B - T) * (0.3 + i * 0.25);
      const w = i < lines_ ? 1 : i === lines_ ? ph : 0;
      if (w > 0) line(L + 2, y, L + 2 + (Rr - L - 4) * w, y);
    }
    const hx = L + 3 + (Rr - L - 6) * ph + sin(actT * 30) * 0.6;
    const hy = T + (B - T) * (0.3 + Math.min(lines_, 2) * 0.25) - 1;
    hand(cx - r * 0.85, cy + r * 0.4, nx - r * 0.7, ny);
    hand(cx + r * 0.85, cy + r * 0.35, hx, hy);
    c.strokeStyle = P.gold; c.lineWidth = 1.6; line(hx, hy, hx + 4, hy - 6);
  }
  /** a little book open in his hands; a page turns every ~1.4 s (or he naps over it) */
  function drawBook(cx, cy, napping) {
    const bx = cx, by = cy + r * 0.78, w = r * 0.72, h = r * 0.5;
    rrect(bx - w - 1.5, by - h - 1, bx + w + 1.5, by + h * 0.6 + 1.5, 2); fill(P.clay);
    c.fillStyle = '#FFFCF7';
    c.fillRect(bx - w, by - h, w - 0.6, h * 1.6); c.fillRect(bx + 0.6, by - h, w - 0.6, h * 1.6);
    c.strokeStyle = owoA('#8C8279', 0.6); c.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) { const y = by - h * 0.6 + i * h * 0.45; line(bx - w + 2, y, bx - 2, y); line(bx + 2, y, bx + w - 2, y); }
    if (!napping) {
      const t = (actT % 1.4) / 1.4;
      if (actT > 0.8 && t > 0.7) {                                         // the turning page
        const f = (t - 0.7) / 0.3, pw = w * cos(PI * f);
        c.fillStyle = '#F1EADF';
        const top = by - h - 1.5 * sin(PI * f);
        c.fillRect(Math.min(bx, bx + pw), top, abs(pw), by + h * 0.6 - top);
      }
      if (actT >= 2.6 && actT <= 3.2) hand(cx + r * 0.85, cy + r * 0.35, cx + r * 0.62, cy - r * 0.15);   // pushes his glasses up
      else hand(cx + r * 0.85, cy + r * 0.4, bx + w, by - h * 0.2);
      hand(cx - r * 0.85, cy + r * 0.4, bx - w, by - h * 0.2);
    }
  }
  /** a clay pot; water drops fall from his little can and a seedling sprouts */
  function drawPot(ground) {
    const px = propX, top = ground - r * 0.8;
    c.beginPath(); c.moveTo(px - r * 0.55, top); c.lineTo(px + r * 0.55, top); c.lineTo(px + r * 0.4, ground - 1); c.lineTo(px - r * 0.4, ground - 1); c.closePath(); fill(P.clay);
    rrect(px - r * 0.62, top - r * 0.14, px + r * 0.62, top + r * 0.08, 1.5); fill(P.clay);
    const g = clamp((actT - 1.6) / 1.8, 0, 1);
    if (g > 0) {
      const sh = r * g;
      c.strokeStyle = P.sage; c.lineWidth = 1.6; line(px, top - r * 0.1, px, top - r * 0.1 - sh);
      if (g > 0.5) {
        const l = (g - 0.5) / 0.5, ly = top - r * 0.1 - sh * 0.8;
        for (const s of [-1, 1]) {
          c.save(); rotAt(s * 35, px, ly);
          oval(px, ly - r * 0.14 * l, px + s * r * 0.42 * l, ly + r * 0.14 * l); fill(P.sage);
          c.restore();
        }
      }
    }
  }
  function drawCan(cx, cy) {
    const pour = actT >= 0.3 && actT <= 2.0;
    const hx = cx + face * r * 1.25, hy = cy + r * 0.1;
    hand(cx + face * r * 0.88, cy + r * 0.38, hx, hy);
    c.save(); rotAt(pour ? face * 28 : 0, hx, hy);
    rrect(hx - r * 0.3, hy - r * 0.05, hx + r * 0.3, hy + r * 0.45, 2); fill(P.sage);
    c.strokeStyle = P.sage; c.lineWidth = 1.6; line(hx + face * r * 0.28, hy + r * 0.1, hx + face * r * 0.7, hy - r * 0.15);   // spout
    c.restore();
  }
  /** he stacks three small steps, then a tiny flag pops up on top */
  function drawSteps(ground) {
    const n = clamp(Math.floor((actT - 0.3) / 0.8), 0, 3) + (actT > 0.3 ? 1 : 0);
    const bw = r * 0.62, bh = r * 0.42;
    for (let i = 0; i < Math.min(n, 3); i++) {
      const pop = clamp((actT - 0.3 - i * 0.8) / 0.25, 0, 1);
      const x0 = propX + (i - 1) * bw * (-face), h = bh * (i + 1) * pop;
      if (h <= 0) continue;
      rrect(x0 - bw / 2, ground - 1 - h, x0 + bw / 2, ground - 1, 1.5); fill(i % 2 === 0 ? P.gold : owoA(P.gold, 0.75));
    }
    if (actT > 3.2) {                                                      // the flag on the top step
      const tx = propX + bw * (-face), ty = ground - 1 - bh * 3, f = Math.min(1, (actT - 3.2) / 0.3);
      c.strokeStyle = P.ink; c.lineWidth = 1.3; line(tx, ty, tx, ty - r * 0.9 * f);
      const wv = sin(actT * 8);
      c.beginPath(); c.moveTo(tx, ty - r * 0.9 * f); c.lineTo(tx + r * 0.5 * f, ty - r * 0.75 * f + wv); c.lineTo(tx, ty - r * 0.58 * f); c.closePath(); fill(P.clay);
    }
  }
  /** a small flickering flame on the ground: his streak's ember */
  function drawEmber(ground) {
    const a = clamp(Math.min(actT / 0.5, (5.2 - actT) / 0.5), 0, 1);
    if (a <= 0) return;
    const ex = propX, base = ground - 2;
    const h = r * (0.95 + sin(clock * 11) * 0.08 + sin(clock * 17) * 0.05), w = r * 0.42;
    for (const [col, s] of [[P.clay, 1], [P.gold, 0.62]]) {
      c.beginPath(); c.moveTo(ex, base - h * s);
      c.bezierCurveTo(ex + w * s, base - h * s * 0.55, ex + w * s * 0.9, base, ex, base);
      c.bezierCurveTo(ex - w * s * 0.9, base, ex - w * s, base - h * s * 0.55, ex, base - h * s);
      fill(owoA(col, a));
    }
    c.strokeStyle = owoA(P.muted, 0.6 * a); c.lineWidth = 2.2;
    line(ex - w, base + 1, ex + w, base - 1); line(ex - w, base - 1, ex + w, base + 1);   // two little logs
  }

  /** his speech bubble: tries five spots around him and picks the one that covers the least */
  function drawSpeech(cx, cy) {
    const FS = 15.5, LH = FS * 1.2;
    c.font = `italic ${FS}px Serif, Georgia, serif`;
    if (!lines) {
      const maxW = Math.max(W * 0.55, 120);
      lines = [];
      let cur_ = '';
      for (const word of speech.split(' ')) {
        const tryL = cur_ ? cur_ + ' ' + word : word;
        if (c.measureText(tryL).width > maxW && cur_) { lines.push(cur_); cur_ = word; } else cur_ = tryL;
      }
      if (cur_) lines.push(cur_);
    }
    const tw = Math.max(...lines.map(l => c.measureText(l).width));
    const padX = 12, padY = 7, tail = 7;
    const bw = tw + padX * 2, bh = lines.length * LH + padY * 2;
    const headY = cy - r * 0.4;
    const R = (l, t, rr, b) => ({ left: l, top: t, right: rr, bottom: b });
    const cands = [
      R(cx - r * 1.5 - tail - bw, headY - bh / 2, cx - r * 1.5 - tail, headY + bh / 2),
      R(cx - bw / 2, cy - r * 1.35 - tail - bh, cx + bw / 2, cy - r * 1.35 - tail),
      R(cx + r * 1.5 + tail, headY - bh / 2, cx + r * 1.5 + tail + bw, headY + bh / 2),
      R(cx - bw + r, cy + r + tail + 4, cx + r, cy + r + tail + 4 + bh),
      R(cx + r * 0.6 - bw, cy - r * 1.35 - tail - bh, cx + r * 0.6, cy - r * 1.35 - tail)];
    const avoid = (avoidOf ? avoidOf() : []).concat(hideOf && hideOf() ? [hideOf()] : []);
    const cost = b => {
      let q = 0;
      if (b.left < 0) q += -b.left * 40; if (b.right > W) q += (b.right - W) * 40;
      if (b.top < -2) q += (-2 - b.top) * 60; if (b.bottom > H + 4) q += (b.bottom - H - 4) * 40;
      for (const a of avoid) {
        const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left), oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ow > 0 && oh > 0) q += ow * oh;
      }
      return q;
    };
    let bi = 0; cands.forEach((b, i) => { if (cost(b) < cost(cands[bi])) bi = i; });
    const b = { ...cands[bi] };
    if (b.left < 2) { const s = 2 - b.left; b.left += s; b.right += s; }
    if (b.right > W - 2) { const s = W - 2 - b.right; b.left += s; b.right += s; }
    const a = clamp(Math.min(speechT / 0.18, (speechDur - speechT) / 0.3), 0, 1);
    const pop = 0.85 + 0.15 * Math.min(1, speechT / 0.18);
    c.save(); scaleAt(pop, pop, (b.left + b.right) / 2, (b.top + b.bottom) / 2);
    // the tail: [base1, tip, base2]
    let t3;
    if (bi === 0) { const ty = clamp(headY, b.top + 8, b.bottom - 8); t3 = [[b.right - 1, ty - 5], [b.right + tail, ty + 1], [b.right - 1, ty + 5]]; }
    else if (bi === 1) { const tx = clamp(cx, b.left + 12, b.right - 12); t3 = [[tx - 5, b.bottom - 1], [tx, b.bottom + tail], [tx + 5, b.bottom - 1]]; }
    else if (bi === 2) { const ty = clamp(headY, b.top + 8, b.bottom - 8); t3 = [[b.left + 1, ty - 5], [b.left - tail, ty + 1], [b.left + 1, ty + 5]]; }
    else if (bi === 4) { const tx = clamp(cx - r * 0.2, b.left + 12, b.right - 12); t3 = [[tx - 5, b.bottom - 1], [tx + 2, b.bottom + tail], [tx + 5, b.bottom - 1]]; }
    else { const tx = clamp(cx - r * 0.3, b.left + 12, b.right - 12); t3 = [[tx - 5, b.top + 1], [tx + 2, b.top - tail], [tx + 5, b.top + 1]]; }
    const tri = () => { c.beginPath(); c.moveTo(...t3[0]); c.lineTo(...t3[1]); c.lineTo(...t3[2]); c.closePath(); };
    c.shadowColor = `rgba(0,0,0,${(P.dark ? 0.35 : 0.14) * a})`; c.shadowBlur = 8; c.shadowOffsetY = 2;
    rrect(b.left, b.top, b.right, b.bottom, 14); fill(owoA(P.card, a)); tri(); c.fill();
    c.shadowColor = 'transparent';
    rrect(b.left, b.top, b.right, b.bottom, 14); stroke(owoA(P.gold, 0.7 * a), 1.1);
    tri(); fill(owoA(P.card, a));                       // covers the outline where the tail joins
    c.strokeStyle = owoA(P.gold, 0.7 * a); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(...t3[0]); c.lineTo(...t3[1]); c.lineTo(...t3[2]); c.stroke();
    c.fillStyle = owoA(P.ink, a); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    lines.forEach((l, i) => c.fillText(l, b.left + padX, b.top + padY + i * LH + FS * 0.95));
    c.restore();
  }

  if (portrait) setTimeout(() => { kick(); me.wave(); }, 250);
  return me;
}
