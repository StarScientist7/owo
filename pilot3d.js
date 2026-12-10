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

  plane.userData = { prop, blur, scarf, eyes };
  return plane;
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
  const { prop, blur, scarf, eyes } = plane.userData;

  let W = 1, H = 1, s = 1, halfW = 1, halfH = 1;
  const SPAN = 7.6, ZAMP = 5, tanH = Math.tan(FOV * Math.PI / 360);
  const fit = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const target = opt.span || (W >= 760 ? 130 : 84);                       // wingspan on screen, in px
    s = target * 2 * D * tanH / (SPAN * H);
    // the box he may use at depth 0, shrunk so that even at his nearest (z = +ZAMP) the whole plane stays on screen
    const near = D / (D - ZAMP), pad = 4.2 * s;
    halfH = Math.max(0, (D * tanH) / near - pad);
    halfW = Math.max(0, (D * tanH * cam.aspect) / near - pad);
    craft.scale.setScalar(s);
  };
  fit(); new ResizeObserver(fit).observe(host);

  // a smooth loop through the box: left-right, up-down and toward/away from you
  const pos = t => new THREE.Vector3(halfW * Math.sin(t * 0.16), halfH * 0.92 * Math.sin(t * 0.13 + 1.1), ZAMP * Math.sin(t * 0.11 + 0.4) * 0.999);
  const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Object3D();
  let prevYaw = null, roll = 0;
  const pose = (t, dt) => {
    const p = pos(t), ahead = pos(t + 0.35), v = ahead.clone().sub(p);
    craft.position.copy(p); craft.position.y += Math.sin(t * 2.1) * 0.15 * s;
    // keep the nose near level: a gentle climb or dive, never straight up or down
    const hz = Math.hypot(v.x, v.z) || 1e-3, lim = 0.3 * hz; v.y = THREE.MathUtils.clamp(v.y, -lim, lim);
    tmp.position.copy(p); tmp.up.copy(up); tmp.lookAt(p.clone().add(v));
    // bank into turns: how fast the heading swings left/right
    const yaw = Math.atan2(v.x, v.z);
    let dy = prevYaw === null ? 0 : yaw - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); prevYaw = yaw;
    const want = THREE.MathUtils.clamp(-dy / Math.max(dt, 1e-3) * 0.9, -0.85, 0.85);
    roll += (want - roll) * Math.min(1, dt * 3);
    craft.quaternion.copy(tmp.quaternion); craft.rotateZ(roll);
  };

  const scBase = scarf.userData.base, scPos = scarf.geometry.attributes.position;
  const animate = (t, dt) => {
    pose(t, dt);
    prop.rotation.z += dt * 38; blur.visible = true;
    for (let i = 0; i < scPos.count; i++) {
      const z = scBase[i * 3 + 2], k = -z / 1.9;
      scPos.array[i * 3 + 1] = scBase[i * 3 + 1] + Math.sin(t * 11 + z * 2.4) * 0.22 * k;
      scPos.array[i * 3] = scBase[i * 3] + Math.sin(t * 7 + z * 1.7) * 0.12 * k;
    }
    scPos.needsUpdate = true;
    const blink = (t % 4.3) < 0.12 ? 0.12 : 1; eyes.forEach(e => e.scale.y = blink);
  };

  if (opt.view) { animate(3, 1 / 60); craft.position.set(0, 0, 0); craft.rotation.set(opt.view[1] || 0, opt.view[0], 0); craft.rotateZ(opt.view[2] || 0);
                  renderer.render(scene, cam); return; }                     // test-only: a fixed angle
  if (calm) { animate(5.2, 1 / 60); prop.rotation.z = 0.6; blur.visible = false; renderer.render(scene, cam); return; }

  let on = false, running = false, last = 0, t = Math.random() * 40;
  const loop = () => {
    if (!on) { running = false; return; }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    animate(t, dt); renderer.render(scene, cam); requestAnimationFrame(loop);
  };
  new IntersectionObserver(es => { on = es[0].isIntersecting;               // pauses when scrolled away
    if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }).observe(host);
}
