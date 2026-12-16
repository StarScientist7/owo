// OWO the pilot in his biplane: a real 3D model (three.js), flying inside the home headline and never leaving it.
import * as THREE from "./vendor/three.module.min.js";

const RUST = 0xE8743B, RUST_DARK = 0xB9542A, NAVY = 0x14324A, WHITE = 0xF6F8FA, SKY = 0x8FD3F4, RED = 0xE5484D, STEEL = 0x8AA3B5;

function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o }); }

// the biplane, nose along +Z, wings along X, about 7.6 units wide
function buildPlane() {
  const plane = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, parent = plane) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); parent.add(me); return me; };

  // fuselage: a smooth teardrop turned on a lathe
  const prof = [[0, -3.3], [0.3, -3.1], [0.5, -2.2], [0.8, -0.8], [0.95, 0.6], [0.92, 1.5], [0.75, 2.05], [0, 2.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(prof, 32); body.rotateX(Math.PI / 2);
  add(body, mat(RUST, { roughness: 0.4 }));
  add(new THREE.TorusGeometry(0.62, 0.08, 10, 28), mat(NAVY), 0, 0.7, -1.55).rotation.x = Math.PI / 2;      // cockpit rim
  const stripe = add(new THREE.TorusGeometry(0.93, 0.05, 8, 32), mat(WHITE), 0, 0, 0.9);                     // white band

  // wings, struts, tail
  const wingM = mat(WHITE, { roughness: 0.5 }), tipM = mat(RUST_DARK), navyM = mat(NAVY);
  const wing = (y, z, w) => {
    add(new THREE.BoxGeometry(w, 0.16, 1.35), wingM, 0, y, z);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.5, 0.17, 1.36), tipM, s * (w / 2 - 0.25), y, z);
  };
  wing(-0.45, 0.55, 7.2); wing(1.6, 0.8, 7.6);
  for (const s of [-1, 1]) for (const dz of [0.2, 1.15]) {
    const st = add(new THREE.CylinderGeometry(0.05, 0.05, 2.05, 6), navyM, s * 2.6, 0.58, dz);
  }
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 6), navyM, s * 0.45, 1.1, 0.8).rotation.z = s * 0.5;   // cabane struts
  add(new THREE.BoxGeometry(2.8, 0.1, 0.85), wingM, 0, 0.15, -2.85);                                           // tailplane
  const fin = new THREE.Shape(); fin.moveTo(0.3, 0); fin.lineTo(-0.9, 0); fin.lineTo(-1.25, 1.35); fin.lineTo(-0.55, 1.35); fin.closePath();
  const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  finG.rotateY(-Math.PI / 2); finG.translate(0.06, 0.25, -2.35);
  add(finG, tipM);

  // nose, spinner, propeller (spins), prop blur disc
  add(new THREE.CylinderGeometry(0.62, 0.72, 0.45, 24), navyM, 0, 0, 2.05).rotation.x = Math.PI / 2;
  add(new THREE.ConeGeometry(0.28, 0.55, 16), mat(STEEL, { metalness: 0.6, roughness: 0.3 }), 0, 0, 2.5).rotation.x = Math.PI / 2;
  const prop = new THREE.Group(); prop.position.set(0, 0, 2.38); plane.add(prop);
  const bladeM = mat(0x6B4A33, { roughness: 0.7 });
  for (const a of [0, Math.PI]) { const b = add(new THREE.BoxGeometry(0.2, 1.35, 0.06), bladeM, 0, 0.68, 0, prop); b.position.applyAxisAngle(new THREE.Vector3(0, 0, 1), a); b.rotation.z = a; }
  const blur = add(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 2.42);

  // wheels
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), navyM, s * 0.55, -0.85, 1.0).rotation.z = s * -0.45;
    add(new THREE.TorusGeometry(0.3, 0.13, 10, 20), mat(0x1E2730, { roughness: 0.9 }), s * 0.85, -1.38, 1.0).rotation.y = Math.PI / 2;
  }
  add(new THREE.SphereGeometry(0.12, 10, 8), navyM, 0, 0.05, -3.25);                                           // tail skid

  // OWO in the cockpit
  const owo = new THREE.Group(); owo.position.set(0, 1.3, -1.55); plane.add(owo);
  add(new THREE.SphereGeometry(0.78, 32, 24), mat(WHITE, { roughness: 0.65 }), 0, 0, 0, owo);
  const eyeM = mat(NAVY, { roughness: 0.3 }), eyes = [];
  for (const s of [-1, 1]) {
    const e = add(new THREE.SphereGeometry(0.15, 16, 12), eyeM, s * 0.28, 0.06, 0.7, owo); e.scale.set(1, 1, 0.45); eyes.push(e);
    add(new THREE.SphereGeometry(0.045, 8, 6), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), s * 0.28 + 0.05, 0.12, 0.76, owo);
    const ch = add(new THREE.CircleGeometry(0.11, 16), new THREE.MeshBasicMaterial({ color: 0xFFB3A1, transparent: true, opacity: 0.75 }), s * 0.5, -0.17, 0.56, owo);
    ch.lookAt(owo.localToWorld(new THREE.Vector3(s * 1.4, -0.4, 1.6)));
  }
  const w = new THREE.CurvePath(), wp = [[-0.2, -0.24], [-0.1, -0.33], [0, -0.24], [0.1, -0.33], [0.2, -0.24]].map(([x, y]) => new THREE.Vector3(x, y, Math.sqrt(0.78 ** 2 - x * x - y * y) + 0.005));
  for (let i = 0; i < 4; i++) w.add(new THREE.LineCurve3(wp[i], wp[i + 1]));
  add(new THREE.TubeGeometry(w, 40, 0.028, 6), eyeM, 0, 0, 0, owo);                                            // the "w" mouth
  // goggles on the forehead, strap round the head
  add(new THREE.TorusGeometry(0.66, 0.055, 8, 32), navyM, 0, 0.4, 0, owo).rotation.x = Math.PI / 2 - 0.25;
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.25, 0.52, 0.5); g.rotation.x = -0.55; owo.add(g);
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 20), navyM, 0, 0, 0, g).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.13, 20), mat(SKY, { roughness: 0.15, metalness: 0.3 }), 0, 0, 0.065, g);
  }
  // red scarf: a knot at the neck and a ribbon that flutters behind
  add(new THREE.TorusGeometry(0.5, 0.11, 8, 24), mat(RED), 0, 0.7, -1.55).rotation.x = Math.PI / 2;
  const scG = new THREE.PlaneGeometry(0.34, 1.9, 1, 14); scG.translate(0, 0.95, 0); scG.rotateX(-Math.PI / 2);
  const scarf = add(scG, mat(RED, { side: THREE.DoubleSide }), 0.42, 0.72, -2.05);
  scarf.userData.base = scG.attributes.position.array.slice();

  plane.userData = { prop, blur, scarf, eyes, owo };
  return plane;
}


// ---------------------------------------------------------------- the parachute parcel (DROP's trick)
function buildParcel(s) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.9), mat(0xC98A4B, { roughness: 0.8 })); g.add(box);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.93, 0.77, 0.18), mat(RED)); g.add(band);
  const chute = new THREE.Group(); chute.position.y = 2.1; g.add(chute);
  for (let i = 0; i < 8; i++) chute.add(new THREE.Mesh(new THREE.SphereGeometry(1.35, 6, 8, i * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2),
    mat(i % 2 ? WHITE : RUST, { side: THREE.DoubleSide, roughness: 0.7 })));
  const pts = []; for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) pts.push(x * 0.4, 0.38, z * 0.4, x * 0.95, 2.1, z * 0.95);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: NAVY, transparent: true, opacity: 0.6 })));
  g.userData.chute = chute; g.scale.setScalar(s);
  return g;
}

// ---------------------------------------------------------------- a cloth banner with one fun fact
function buildBanner(text, s) {
  const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  const c = document.createElement("canvas"), x = c.getContext("2d"), H = 128;
  x.font = `700 64px ${font}`; const tw = Math.ceil(x.measureText(text).width);
  c.width = tw + 120; c.height = H;
  x.fillStyle = "#FFF8EE"; x.fillRect(0, 0, c.width, H);
  x.fillStyle = "#E8743B"; x.fillRect(0, 0, c.width, 10); x.fillRect(0, H - 10, c.width, 10);
  x.fillStyle = "#14324A"; x.font = `700 64px ${font}`; x.textBaseline = "middle"; x.fillText(text, 60, H / 2 + 3);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const bh = 1.7, bw = bh * c.width / H;
  const geo = new THREE.PlaneGeometry(bw, bh, 24, 1); geo.translate(-bw / 2, 0, 0);       // front edge at x = 0
  const cloth = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
  const g = new THREE.Group(); g.add(cloth);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), mat(NAVY)); g.add(rope);
  g.userData = { cloth, rope, base: geo.attributes.position.array.slice(), bw, tex };
  g.scale.setScalar(s);
  return g;
}

export function start(host, opt = {}) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const D = 40, FOV = 30, cam = new THREE.PerspectiveCamera(FOV, 1, 1, 200); cam.position.set(0, 0, D);
  scene.add(new THREE.HemisphereLight(0xfff4ea, 0x6f6a8a, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-8, 12, 14); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xFFB48A, 1.2); rim.position.set(10, -4, -8); scene.add(rim);

  const craft = new THREE.Group(), plane = buildPlane(); craft.add(plane); scene.add(craft);
  const { prop, blur, scarf, eyes, owo } = plane.userData;
  const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a);

  // ---- the canvas covers the whole width of the window (so he can leave and come back) and the height of the headline.
  // It is exactly as wide as the window, never wider, so the page never gets a sideways scroll.
  const hero = host.parentElement, SPAN = 7.6, ZAMP = 5, tanH = Math.tan(FOV * Math.PI / 360);
  let W = 1, H = 1, CH = 1, upp = 1, s = 1, box = { x0: -1, x1: 1, y: 1 }, exitX = 10, bannerV = 1, placeCloud = () => {}, big = false;
  // the world is always framed by the headline; in "big" mode (tricks) the canvas covers the whole window, so loops,
  // rolls and the close call are never cut off by the headline's edges
  const view = () => cam.setViewOffset(W, H, 0, big ? -hero.getBoundingClientRect().top : 0, W, CH);
  const fit = () => {
    const hr = hero.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    W = vw || 1; H = hero.clientHeight || 1; CH = big ? innerHeight || 1 : H;
    Object.assign(host.style, big ? { left: "0px", top: "0px", width: vw + "px", height: CH + "px" } : { left: -hr.left + "px", top: "", width: vw + "px", height: "" });
    renderer.setSize(W, CH, false); cam.aspect = W / H; view();
    upp = 2 * D * tanH / H;
    s = (opt.span || (hr.width >= 700 ? 130 : 84)) * upp / SPAN;
    const near = D / (D - ZAMP), pad = 4.2 * s, toX = px => (px - W / 2) * upp;
    const side = document.querySelector(".side"), sr = side && getComputedStyle(side).display !== "none" ? side.getBoundingClientRect() : null;
    const right = sr ? sr.left - 12 : W;                     // he never hides behind the side panel
    box = { x0: toX(0) / near + pad, x1: toX(right) / near - pad, y: Math.max(0.1, D * tanH / near - pad) };
    if (box.x1 < box.x0) box.x0 = box.x1 = (box.x0 + box.x1) / 2;
    exitX = W / 2 * upp + SPAN * s * 1.2; bannerV = Math.max(70, W / 16) * upp;   // banner passes: 70-90 px a second
    placeCloud();
    craft.scale.setScalar(s);
  };
  fit(); new ResizeObserver(fit).observe(hero); addEventListener("resize", fit);
  const setBig = v => { if (v === big) return; big = v; if (v) document.body.append(host); else hero.prepend(host); host.classList.toggle("big", v); fit(); };
  const sky = () => { const t = hero.getBoundingClientRect().top; return { top: (H / 2 + t) * upp, bot: (H / 2 + t - innerHeight) * upp }; };   // window edges, in world units

  // ---- facts for the banners (built by site-desk.py from the real GitHub numbers)
  let facts = ["Small apps, made with care", "0 ads. 0 accounts.", "Tell a friend. I need passengers!"], fi = 0;
  fetch(new URL("facts.json", import.meta.url)).then(r => r.ok ? r.json() : null)
    .then(j => { if (Array.isArray(j) && j.length) { facts = j.sort(() => Math.random() - 0.5); live(); } }).catch(() => {});
  // the downloads banner shows the same live GitHub total as the "By the numbers" box (desk.js), not the number from the last site build
  const live = () => { const n = window.owoDownloads; if (!n) return;
    facts = facts.map(f => /^[\d,]+ downloads and counting$/.test(f) ? `${n.toLocaleString("en")} downloads and counting` : f); };
  addEventListener("owo:downloads", live);

  // ---- smoke puffs (loops and rolls)
  const puffs = [], puffM = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), puffM()); m.visible = false; m.userData.life = 0; scene.add(m); puffs.push(m); }
  let pi = 0, puffT = 0;
  const puff = at => { const m = puffs[pi++ % puffs.length]; m.position.copy(at); m.userData.life = 1; m.visible = true; m.scale.setScalar(0.35 * s); };

  // ---- his cloud: tap or click OWO and he lands on it for a rest (everything stops); tap again and he takes off
  const cloud = new THREE.Group(), cloudM = mat(0xffffff, { roughness: 0.95, transparent: true, opacity: 0 });
  for (const [x, y, r] of [[0, 0, 1.6], [1.6, -0.2, 1.2], [-1.6, -0.25, 1.15], [0.8, 0.7, 1.1], [-0.7, 0.6, 1.0], [2.7, -0.45, 0.8], [-2.6, -0.45, 0.75]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cloudM); m.position.set(x, y, 0); m.scale.z = 0.7; cloud.add(m); }
  cloud.visible = false; scene.add(cloud);
  placeCloud = () => {                                     // top right, in the clear strip: wheels just above the "OWO APPS" line
    const ppu = s / upp, px = Math.max(bandPx() - 6 - 1.5 * ppu, 2.3 * ppu + 2);
    cloud.scale.setScalar(s * 0.7); cloud.position.set(box.x1 - SPAN * s * 0.4, (H / 2 - px) * upp * (D + 3) / D - (1.6 * 0.7 + 1.45) * s, -3); };
  placeCloud();
  const seatPos = () => cloud.position.clone().add(new V3(0, (1.6 * 0.7 + 1.45) * s, 0));
  let cloudFade = 0, asleep = false;

  // ---- flight state
  const P = new V3((box.x0 + box.x1) / 2, 0, 0), dir = new V3(1, 0, 0), wp = new V3();
  const base = () => SPAN * s * 1.25;                      // DROP's pace: about 1.25 wingspans a second
  let speed = base(), tSpeed = speed, speedT = 0, roll = 0, extraRoll = 0, mode = "cruise", modeT = 0, nextTrick = rnd(6, 9), lastTrick = "", tricks = 0;
  let cc = null, lastClose = -9, wink = 0, oi = 0, loop = null, rollT = -1, exitSide = 1, awayFor = 0, then = null, banner = null, parcels = [], prevYaw = 0, front = false, headTurn = 0, wpT = 0;
  const pickWp = () => {
    for (let k = 0; k < 6; k++) {
      wp.set(rnd(box.x0, box.x1), rnd(-0.8, 0.8) * box.y, rnd(-0.9, 0.9) * ZAMP);
      if (wp.distanceTo(P) > Math.max(SPAN * s * 3, (box.x1 - box.x0) * 0.4)) break;   // far apart: long, lazy arcs
    }
    wpT = 0;
  };
  pickWp();
  const steer = (target, dt, rate) => {
    const want = target.clone().sub(P); const hz = Math.hypot(want.x, want.z) || 1e-3;
    want.y = clamp(want.y, -0.32 * hz, 0.32 * hz); want.normalize();
    const ang = dir.angleTo(want), maxA = rate * dt;
    if (ang < 1e-4) return;
    if (ang > 3.0) { dir.applyAxisAngle(new V3(0, 1, 0), maxA); return; }   // straight behind: swing round
    dir.lerp(want, Math.min(1, maxA / ang)).normalize();
  };
  // wide turns: never tighter than ~1.8 wingspans, a bit tighter only if the headline is short
  const turnRate = () => speed / clamp(0.22 * Math.min(box.x1 - box.x0, 2 * box.y), SPAN * s * 0.9, SPAN * s * 1.8);   // radius fits the screen
  const orient = (f, up) => {                                // +Z along f, +Y towards up
    const z = f.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    craft.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };

  // ---- tricks
  const startExit = after => { mode = "exit"; modeT = 0; exitSide = P.x > (box.x0 + box.x1) / 2 ? 1 : -1; then = after; };
  const trick = () => {
    const pool = ["loop", "loop", "roll", "roll", "drop", "drop", "away"].filter(t => t !== lastTrick);
    tricks++;
    let t = tricks % 3 === 2 ? "banner" : tricks - lastClose >= 4 && Math.random() < 0.5 ? "close" : null;   // the close call stays rare
    t = opt.order ? opt.order[oi++ % opt.order.length] : t || pool[Math.floor(Math.random() * pool.length)];   // opt.order: test-only
    if (t === "loop") {                                      // a full-size loop; dives first if he needs the height
      const h = new V3(dir.x, 0, dir.z).normalize(), m = 4.2 * s, lim = sky(), R = Math.max(box.y * 0.85, SPAN * s * 1.05);
      const y0 = Math.max(lim.bot + m, Math.min(P.y, lim.top - m - 2 * R)), r = Math.min(R, (lim.top - m - y0) / 2);
      const run = Math.max(0, P.y - y0) / Math.tan(0.55) + r, ax = Math.abs(h.x);
      const room = ax > 0.2 ? (h.x > 0 ? exitX * 0.85 - P.x : P.x + exitX * 0.85) / ax : 1e9;
      if (r < R * 0.6 || Math.abs(P.z) > ZAMP * 0.8 || run > room) t = "roll";
      else { setBig(true); loop = { p0: P.clone(), y0, h, r, th: 0, dur: clamp(2 * Math.PI * r / base(), 2.8, 4.6) }; mode = P.y - y0 > 0.3 * s ? "setup" : "loop"; modeT = 0; }
    }
    if (t === "roll") { rollT = 0; setBig(true); }
    if (t === "close") {                                     // he flies off, turns, and comes straight at you
      setBig(true); lastClose = tricks; mode = "close"; modeT = 0;
      cc = { ph: "back", x: rnd(-0.3, 0.3) * (box.x1 - box.x0) / 2 + (box.x0 + box.x1) / 2, y: rnd(-0.3, 0.3) * box.y };
    }
    if (t === "drop") { const pc = buildParcel(s); pc.position.copy(P).add(new V3(0, -1.2 * s, 0)); pc.userData.v = dir.clone().multiplyScalar(speed * 0.5);
                        pc.userData.t = 0; pc.userData.chute.scale.setScalar(0.05); scene.add(pc); parcels.push(pc); }
    if (t === "banner") startExit("banner");
    if (t === "away") startExit("enter");
    lastTrick = t; nextTrick = rnd(12, 20);
  };
  // banner lane: the empty band between the top of the headline area and the small "OWO APPS" line
  function bandPx() { const h1 = hero.querySelector("p, h1"); return h1 ? h1.getBoundingClientRect().top - hero.getBoundingClientRect().top : H * 0.2; }
  function laneY() {                                          // plane centre: halfway down the band, but never clipped at the top
    const ppu = s / upp, px = Math.max(bandPx() * 0.5, 2.4 * ppu + 2);
    return (H / 2 - px) * upp * (D - 1.5) / D; }
  const enterFrom = side => {                                // come back in from the left (side -1) or right (+1)
    P.set(side * exitX, rnd(-0.6, 0.6) * box.y, 0); dir.set(-side, 0, 0); craft.visible = true;
  };

  const scBase = scarf.userData.base, scPos = scarf.geometry.attributes.position;
  const up = new V3(0, 1, 0);
  const animate = (t, dt) => {
    modeT += dt; speedT -= dt;
    if (speedT <= 0) { tSpeed = base() * rnd(0.8, 1.3); speedT = rnd(3, 6); }       // variable speed, within a gentle range
    const acc = base() * 0.3 * dt;                            // speed changes gradually (Reynolds' "max force")
    if (mode !== "rest") speed += clamp(tSpeed - speed, -acc, acc);
    let f = dir, planeUp = up, bank = 0;

    if (mode === "cruise") {
      wpT += dt; if (P.distanceTo(wp) < SPAN * s * 2 || wpT > 12) pickWp();
      // containment (Reynolds): if he'd leave the box soon, head back towards the middle, turning a little harder
      const ahead = P.clone().addScaledVector(dir, SPAN * s * 1.5);
      const far = P.clone().addScaledVector(dir, SPAN * s * 2.5);
      if (ahead.x < box.x0 || ahead.x > box.x1 || Math.abs(ahead.z) > ZAMP) {
        steer(new V3((box.x0 + box.x1) / 2, 0, 0), dt, turnRate() * 1.8); wpT = 99;
      } else if (Math.abs(far.y) > box.y * 0.8) steer(new V3(wp.x, 0, wp.z), dt, turnRate());   // level off well before the edge
      else steer(wp, dt, turnRate());
      P.addScaledVector(dir, speed * dt);
      if (Math.abs(P.x) > exitX) { mode = "away"; modeT = 0; awayFor = rnd(0.6, 1.4); craft.visible = false; exitSide = Math.sign(P.x); then = "enter"; }   // safety net
      if ((nextTrick -= dt) <= 0) trick();
    } else if (mode === "loop") {
      const L = loop;                                         // like a real plane: slower over the top of the loop
      L.th = Math.min(2 * Math.PI, L.th + dt * 2 * Math.PI / L.dur * (1.25 - 0.5 * Math.sin(L.th / 2) ** 2)); const th = L.th;
      P.copy(L.p0).addScaledVector(L.h, L.r * Math.sin(th)).addScaledVector(up, L.r * (1 - Math.cos(th)));
      f = L.h.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th));
      planeUp = up.clone().multiplyScalar(Math.cos(th)).addScaledVector(L.h, -Math.sin(th));
      if ((puffT -= dt) <= 0) { puff(P.clone().addScaledVector(f, -3.4 * s)); puffT = 0.06; }
      if (th >= 2 * Math.PI) { dir.copy(L.h); mode = "cruise"; pickWp(); }
    } else if (mode === "setup") {                           // a short dive to the height the loop needs
      const L = loop, a = 0.55 * clamp((P.y - L.y0) / (SPAN * s * 0.5), 0.12, 1);
      dir.lerp(L.h.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, -Math.sin(a)), Math.min(1, dt * 4)).normalize();
      P.addScaledVector(dir, speed * dt);
      if (P.y <= L.y0 || modeT > 4) { P.y = L.y0; L.p0 = P.clone(); dir.copy(L.h); mode = "loop"; modeT = 0; }
    } else if (mode === "close") {
      const C = cc, eye = new V3(0, 0, D);
      if (C.ph === "back") {                                  // away from you, deep into the sky
        steer(new V3(C.x, C.y, -ZAMP * 4), dt, turnRate() * 1.6); P.addScaledVector(dir, speed * dt);
        if (P.z < -ZAMP * 2.6 || modeT > 3) { C.ph = "turn"; modeT = 0; }
      } else if (C.ph === "turn") {                           // swing round to face you
        steer(eye, dt, turnRate() * 2.4); P.addScaledVector(dir, speed * dt);
        if (dir.angleTo(eye.clone().sub(P).normalize()) < 0.3 || modeT > 3.5) { C.ph = "dive"; modeT = 0;
          const t0 = hero.getBoundingClientRect().top; C.cy = (H / 2 + t0 - innerHeight / 2) * upp;           // the middle of your screen
          C.pull = Math.max(7, SPAN * s * D / (upp * 0.6 * W)); }                                           // pull up when he's 60% of the screen wide
      } else if (C.ph === "dive") {                           // straight at you, faster and faster
        speed = Math.min(base() * 4.5, Math.max(speed, base() * 1.5) + base() * 3.5 * dt);
        const k = (D - P.z) / D, onRay = new V3(0, C.cy * k - 1.1 * s, P.z);                                            // the line from your eye through the screen's middle
        P.x += (onRay.x - P.x) * Math.min(1, dt * 2.5); P.y += (onRay.y - P.y) * Math.min(1, dt * 2.5);
        dir.lerp(eye.clone().sub(P).normalize(), Math.min(1, dt * 4)).normalize(); P.addScaledVector(dir, speed * dt);
        f = dir.clone(); f.y -= 0.35; f.normalize();                                                         // nose tipped down: you see OWO in the cockpit
        if (D - P.z < C.pull * 1.7) wink = 0.45;
        if (D - P.z < C.pull) { C.ph = "pass"; modeT = 0; C.d0 = dir.clone();
          try { hero.animate([{ transform: "none" }, { transform: "translate(3px,-2px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(2px,1px)" }, { transform: "none" }], { duration: 320 }); } catch (e) {} }
      } else {                                                // pull up, right over your head
        const k = Math.min(1, modeT / 0.4);
        f = C.d0.clone().multiplyScalar(1 - k).addScaledVector(up, k * 1.3).normalize();
        planeUp = up.clone().multiplyScalar(1 - k).addScaledVector(C.d0, -k).normalize();
        P.addScaledVector(f, speed * dt); P.z = Math.min(P.z, D - 6);   // he sweeps over you, never through the screen
        if (modeT > 0.8) { mode = "away"; modeT = 0; awayFor = rnd(1.2, 2.2); craft.visible = false; exitSide = 1; then = "enter"; speed = tSpeed = base(); }
      }
    } else if (mode === "toCloud") {                          // fly to the cloud, slow down, settle on it
      const seat = seatPos(), d = P.distanceTo(seat);
      if (d > SPAN * s * 1.6) { steer(seat, dt, turnRate() * 2); speed = clamp(speed, base() * 0.7, base()); P.addScaledVector(dir, speed * dt); }
      else { const k = Math.min(1, dt * 2.2); P.lerp(seat, k); dir.lerp(new V3(-1, 0, 0.15).normalize(), k).normalize(); speed *= 1 - k;
             if (d < 0.08 * s) { P.copy(seat); mode = "rest"; modeT = 0; } }
    } else if (mode === "rest") {
      P.copy(seatPos()); dir.set(-1, 0, 0.15).normalize(); speed = 0;
      if (modeT > 0.8) asleep = true;                          // fully still: the drawing loop stops
    } else if (mode === "exit") {                            // head off the nearest side, staying level
      steer(new V3(exitSide * exitX * 1.5, P.y, 0), dt, turnRate() * 1.3);
      P.z += (0 - P.z) * Math.min(1, dt * 0.8);
      P.addScaledVector(dir, speed * dt);
      if (Math.abs(P.x) > exitX) { mode = "away"; modeT = 0; awayFor = rnd(0.8, 2.2); craft.visible = false; }
    } else if (mode === "away") {
      if (modeT > awayFor) {
        const side = -exitSide;                              // back from the other side
        enterFrom(side);
        if (then === "banner") {
          P.z = 1.5; P.y = laneY();                            // the clear strip above the headline, in front: nothing covers the words
          banner = buildBanner(facts[fi++ % facts.length], s * Math.max(1, 26 / (1.7 * s / upp)));   // cloth at least 26 px tall on screen
          scene.add(banner); mode = "banner"; modeT = 0;
        } else { mode = "cruise"; pickWp(); wp.x = side * -0.2 * (box.x1 - box.x0) + (box.x0 + box.x1) / 2; }
      }
    } else if (mode === "banner") {                          // a slow, level pass right across, then away again
      P.addScaledVector(dir, bannerV * dt); P.y += Math.sin(t * 0.9) * 0.002 * box.y;
      const { cloth, rope, base: bb, bw } = banner.userData, pos = cloth.geometry.attributes.position;
      const back = -Math.sign(dir.x) || 1, ropeL = 3.4 + 2.2;      // back = +1: the banner trails on the right
      for (let i = 0; i < pos.count; i++) { const x = bb[i * 3], k = back > 0 ? (x + bw) / bw : -x / bw; pos.array[i * 3 + 2] = Math.sin(t * 6 + x * 0.9) * 0.28 * k; pos.array[i * 3 + 1] = bb[i * 3 + 1] + Math.sin(t * 4 + x * 0.6) * 0.08 * k; }
      pos.needsUpdate = true;
      banner.position.set(P.x + back * ropeL * s, P.y - 0.2 * s, P.z);    // always facing you, so the words read left to right
      cloth.position.x = back > 0 ? bw : 0;
      rope.position.set(-back * 1.1, 0.1, 0); rope.rotation.z = Math.PI / 2; rope.scale.y = 2.2;
      if (Math.abs(P.x) > exitX + banner.userData.bw * banner.scale.x) {
        scene.remove(banner); banner.userData.tex.dispose(); banner = null;
        exitSide = Math.sign(P.x); mode = "away"; modeT = 0; awayFor = rnd(0.6, 1.8); craft.visible = false; then = "enter";
      }
    }

    // keep him inside the headline (top and bottom), and inside the depth range
    if (mode === "cruise" || mode === "exit") {               // a soft edge: he eases back, never scrapes along it
      const lim = box.y * 1.02; if (Math.abs(P.y) > lim) P.y += (Math.sign(P.y) * lim - P.y) * Math.min(1, dt * 2.5);
      P.z = clamp(P.z, -ZAMP, ZAMP);
    }
    if (mode === "banner") P.y = Math.min(P.y, H / 2 * upp - 2.3 * s);   // banners may use the strip up top
    craft.position.copy(P); craft.position.y += Math.sin(t * 2.1) * 0.12 * s;

    // bank into turns (from how fast the heading swings), plus the barrel roll
    const yaw = Math.atan2(dir.x, dir.z); let dy = yaw - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); prevYaw = yaw;
    if (mode === "cruise" || mode === "exit" || mode === "toCloud" || (mode === "close" && (cc.ph === "back" || cc.ph === "turn"))) bank = clamp(-dy / Math.max(dt, 1e-3) * 0.9, -0.9, 0.9);
    roll += (bank - roll) * Math.min(1, dt * 3);
    if (rollT >= 0) {
      rollT += dt / 1.3; const e = rollT < 1 ? rollT * rollT * (3 - 2 * rollT) : 1; extraRoll = e * Math.PI * 2;
      if ((puffT -= dt) <= 0) { puff(P.clone().addScaledVector(dir, -3.4 * s)); puffT = 0.07; }
      if (rollT >= 1) { rollT = -1; extraRoll = 0; }
    }
    const r = mode === "loop" ? 0 : roll + extraRoll;
    orient(f, planeUp.clone().applyAxisAngle(f.clone().normalize(), r));

    // behind the words when he's further away, in front when he comes close
    const wantFront = P.z > 1.2 ? true : P.z < -1.2 ? false : front;
    if (wantFront !== front) { front = wantFront; host.classList.toggle("front", front); }

    // propeller, scarf, blink, a glance at you during banner passes
    prop.rotation.z += dt * (speed > 0.05 * base() ? 20 + speed / (s || 1) * 2.5 : 0); blur.visible = speed > 0.3 * base();
    cloudFade = clamp(cloudFade + dt * (mode === "toCloud" || mode === "rest" ? 1.2 : -0.8), 0, 1);
    cloudM.opacity = cloudFade; cloud.visible = cloudFade > 0;
    for (let i = 0; i < scPos.count; i++) {
      const z = scBase[i * 3 + 2], k = -z / 1.9;
      scPos.array[i * 3 + 1] = scBase[i * 3 + 1] + Math.sin(t * 11 + z * 2.4) * 0.22 * k;
      scPos.array[i * 3] = scBase[i * 3] + Math.sin(t * 7 + z * 1.7) * 0.12 * k;
    }
    scPos.needsUpdate = true;
    const blink = (t % 4.3) < 0.12 ? 0.12 : 1; eyes.forEach(e => e.scale.y = blink);
    if (wink > 0) { wink -= dt; eyes[1].scale.y = 0.12; }       // the close call's wink
    const wantHead = mode === "banner" || mode === "toCloud" || mode === "rest" ? -Math.sign(dir.x) * 1.1 : 0;   // looks at you
    headTurn += (wantHead - headTurn) * Math.min(1, dt * 3); owo.rotation.y = headTurn;

    // parcels float down under their parachutes, then fade
    for (const pc of parcels) {
      const u = pc.userData; u.t += dt;
      u.chute.scale.setScalar(Math.min(1, 0.05 + u.t * 2.2));
      u.v.multiplyScalar(Math.max(0, 1 - dt * 1.5));
      pc.position.addScaledVector(u.v, dt); pc.position.y -= dt * (u.t < 0.45 ? 5 : 1.6) * s;
      pc.rotation.z = Math.sin(u.t * 2.2) * 0.25; pc.rotation.y += dt * 0.4;
      const fade = clamp((pc.position.y + box.y * 1.25) / (box.y * 0.4), 0, 1);
      pc.traverse(m => { if (m.material) { m.material.transparent = true; m.material.opacity = fade; } });
      if (fade <= 0) { scene.remove(pc); u.dead = true; }
    }
    parcels = parcels.filter(pc => !pc.userData.dead);
    if (big && rollT < 0 && mode !== "loop" && mode !== "setup" && mode !== "close" && (!craft.visible || (Math.abs(P.y) < box.y * 1.02 && Math.abs(P.z) <= ZAMP))
        && !puffs.some(m => m.userData.life > 0)) setBig(false);
    for (const m of puffs) if (m.userData.life > 0) {
      m.userData.life -= dt / 1.4; const l = Math.max(0, m.userData.life);
      m.material.opacity = 0.55 * l; m.scale.setScalar((0.35 + (1 - l) * 1.1) * s); if (l <= 0) m.visible = false;
    }
  };

  if (opt.view) { animate(3, 1 / 60); craft.position.set(0, 0, 0); craft.rotation.set(opt.view[1] || 0, opt.view[0], 0); craft.rotateZ(opt.view[2] || 0);
                  renderer.render(scene, cam); return; }                     // test-only: a fixed angle
  if (calm) { animate(5.2, 1 / 60); prop.rotation.z = 0.6; blur.visible = false; renderer.render(scene, cam); return; }

  let on = false, running = false, last = 0, t = 0;
  const loopFrame = () => {
    if (!on || asleep) { running = false; return; }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    animate(t, dt); if (big) view(); renderer.render(scene, cam); requestAnimationFrame(loopFrame);
  };
  new IntersectionObserver(es => { on = es[0].isIntersecting; if (!on) setBig(false);   // pauses when scrolled away
    if (on && !running && !asleep) { running = true; last = performance.now(); requestAnimationFrame(loopFrame); } }).observe(hero);
  const wake = () => { asleep = false; if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(loopFrame); } };

  // ---- tap / click OWO (or the hidden keyboard button) to give him a rest; the choice is remembered
  const KEY = "owo-pilot-rest", btn = document.createElement("button");
  btn.type = "button"; btn.className = "pilot-btn"; hero.append(btn);
  const label = () => { btn.textContent = mode === "rest" || mode === "toCloud" ? "Let OWO fly again" : "Pause OWO's flight"; };
  const toggle = () => {
    if (mode === "rest" || mode === "toCloud") {
      mode = "cruise"; modeT = 0; speed = base() * 0.4; tSpeed = base(); pickWp(); nextTrick = rnd(8, 12);
      try { localStorage.removeItem(KEY); } catch (e) {}
    } else {
      if (banner) { scene.remove(banner); banner.userData.tex.dispose(); banner = null; }
      if (!craft.visible) enterFrom(1);
      if (mode === "close") { craft.visible = false; enterFrom(1); }
      loop = null; rollT = -1; extraRoll = 0; mode = "toCloud"; modeT = 0;
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
    }
    label(); wake();
  };
  btn.addEventListener("click", toggle);
  const onOwo = (x, y) => {                                 // is the pointer on OWO (or his cloud)?
    const cr = renderer.domElement.getBoundingClientRect(), v = craft.position.clone().project(cam);
    if (!craft.visible) return false;
    const px = (v.x + 1) / 2 * cr.width + cr.left, py = (1 - v.y) / 2 * cr.height + cr.top, r = SPAN * s / upp * 0.6 * D / (D - craft.position.z);
    return Math.hypot(x - px, y - py) < r;
  };
  document.addEventListener("click", e => {
    if (e.target.closest("a, button, input, textarea, select, label, summary")) return;
    if (onOwo(e.clientX, e.clientY)) toggle();
  });
  let mv = 0;
  hero.addEventListener("pointermove", e => { if (performance.now() - mv < 80) return; mv = performance.now();
    hero.style.cursor = onOwo(e.clientX, e.clientY) ? "pointer" : ""; });
  try { if (localStorage.getItem(KEY) === "1") { mode = "rest"; cloudFade = 1; P.copy(seatPos()); } } catch (e) {}
  label();
  if (opt.order) host._dbg = () => ({ mode, x: +P.x.toFixed(1), y: +P.y.toFixed(1), z: +P.z.toFixed(1), seat: seatPos().toArray().map(v => +v.toFixed(1)), sp: +(speed / base()).toFixed(2), vis: craft.visible, exitX: +exitX.toFixed(1), b: !!banner, big, ph: cc && cc.ph });   // test-only
}
