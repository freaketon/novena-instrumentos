// Guacharaca, triángulo, claves y flautica.
import * as THREE from 'three';
import { Spring, ScrapeTracker, semis } from '../gestures.js';
import { lathe, smooth, mesh, ring, cylinderBetween } from '../parts.js';

export function guacharaca({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const L = 1.55, R = 0.2, groove = 0.055;
  // caña con surcos tallados en el tramo central
  const profile = [...smooth([[0.0, -L - 0.02], [R * 0.9, -L], [R * 1.08, -L + 0.07], [R, -L + 0.2], [R, -L + 0.3]], 14)];
  const y0 = -L + 0.34, y1 = L - 0.34, n = Math.round((y1 - y0) / groove);
  for (let i = 0; i <= n; i++) {
    const y = y0 + (i / n) * (y1 - y0);
    profile.push([R, y - groove * 0.26], [R - 0.03, y], [R, y + groove * 0.26]);
  }
  profile.push(...smooth([[R, L - 0.3], [R, L - 0.2], [R * 1.08, L - 0.07], [R * 0.9, L], [0.0, L + 0.02]], 14));
  const cane = lathe(profile, M.cane, { zone: 'cana', seg: 56 });
  tilt.add(cane);
  for (const s of [-1, 1]) { // nudos de la caña y amarres
    tilt.add(ring(R * 1.06, 0.022, M.woodDark, 'cana', s * (L - 0.07)));
    tilt.add(ring(R + 0.012, 0.018, M.leather, 'cana', s * (L - 0.27)));
  }

  // trinche: mango de madera con dientes de alambre
  const fork = new THREE.Group();
  const handle = lathe(smooth([[0.0, 0], [0.06, 0.02], [0.07, 0.3], [0.055, 0.6], [0.065, 0.72], [0.0, 0.74]], 24), M.woodDark, { seg: 24 });
  handle.rotation.z = -Math.PI / 2; // hacia la derecha
  handle.position.x = 0.36;
  fork.add(handle);
  const ferrule = ring(0.066, 0.016, M.brass);
  ferrule.rotation.set(0, Math.PI / 2, 0);
  ferrule.position.set(0.4, 0, 0);
  fork.add(ferrule);
  const tines = [];
  for (let i = 0; i < 6; i++) {
    const y = (i - 2.5) * 0.045;
    const t = cylinderBetween(new THREE.Vector3(0.4, y * 0.35, 0), new THREE.Vector3(-0.34, y, 0.015), 0.009, M.steel, undefined, 6);
    fork.add(t); tines.push(t);
  }
  fork.position.set(0, 0.3, R + 0.02);
  fork.rotation.z = 0.12;
  tilt.add(fork);
  tilt.rotation.z = 0.16;
  tilt.rotation.x = -0.06;

  const tracker = new ScrapeTracker({ ridge: 10, maxSpeed: 1700 });
  const follow = new Spring(240, 22);
  const shiver = new Spring(900, 10);
  let voice = null, level = 0, lastMove = 0, forkY = 0.3, dragging = false;

  const setVoice = (lv) => {
    if (!voice) return;
    const now = voice.ctx.currentTime;
    voice.gain.setTargetAtTime(lv <= 0.01 ? 0 : 0.18 + 0.82 * Math.pow(lv, 0.7), now, 0.025);
    voice.rate.setTargetAtTime((0.72 + 0.85 * lv) * (tracker.dir > 0 ? 1 : 1.1), now, 0.03);
  };
  const aim = (x, y) => {
    const hit = stage.pick(x, y);
    if (hit?.point) forkY = THREE.MathUtils.clamp(tilt.worldToLocal(hit.point.clone()).y, -L + 0.4, L - 0.4);
  };

  return {
    id: 'guacharaca', name: 'Guacharaca', hint: 'Raspa con el dedo de arriba abajo',
    group, sounds: ['guiro_largo', 'guiro_corto', 'guiro_golpe'], defaultZone: 'cana', elevation: 6,
    hit(zone, info) {
      tracker.reset();
      dragging = true;
      if (info.x !== undefined) { aim(info.x, info.y); tracker.move(info.y, info.t); lastMove = info.t; }
      audio.play('guiro_golpe', { gain: 0.45, humanize: 0.05 });
      shiver.kick(8);
      buzz(6);
    },
    dragMove(p) {
      if (p.last !== false) aim(p.x, p.y); // una sola búsqueda por cuadro
      const r = tracker.move(p.y, p.t);
      lastMove = p.t;
      level = r.level;
      if ((r.reversed || !voice) && level > 0.02) {
        // cada cambio de dirección es un raspado nuevo
        voice?.stop(0.04);
        voice = audio.play('guiro_largo', { gain: 0.0001, loop: true, offset: Math.random() * 0.12, wet: 0.7, humanize: 0.04 });
        buzz(5);
      }
      if (r.ridges) shiver.kick(r.ridges * 2.4 * (r.dir || 1));
      setVoice(level);
    },
    dragEnd() {
      dragging = false;
      voice?.stop(0.09); voice = null; level = 0;
    },
    leave() { this.dragEnd(); },
    update(dt, t) {
      if (dragging && voice && performance.now() - lastMove > 70) { // dedo quieto: se apaga
        level = tracker.idle(performance.now());
        setVoice(level < 0.03 ? 0 : level);
      }
      follow.target = forkY;
      fork.position.y = follow.step(dt);
      const s = shiver.step(dt);
      fork.rotation.z = 0.12 + s * 0.012;
      fork.position.z = R + 0.02 + Math.abs(s) * 0.004;
      tilt.rotation.y = Math.sin(t * 0.5) * 0.05;
    },
  };
}

export function triangulo({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const swing = new THREE.Group();
  const s = 1.9, h = s * Math.sqrt(3) / 2;
  const top = new THREE.Vector3(0, h * 2 / 3, 0);
  const bl = new THREE.Vector3(-s / 2, -h / 3, 0);
  const br = new THREE.Vector3(s / 2, -h / 3, 0);
  // varilla de acero doblada, abierta en una esquina
  const path = new THREE.CurvePath();
  const corner = 0.15;
  const toward = (a, b, d) => a.clone().add(b.clone().sub(a).normalize().multiplyScalar(d));
  const pts = [toward(bl, br, 0.26), br, top, toward(bl, top, 0.1)];
  let cur = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = toward(pts[i], pts[i - 1], corner), b = toward(pts[i], pts[i + 1], corner);
    path.add(new THREE.LineCurve3(cur, a));
    path.add(new THREE.QuadraticBezierCurve3(a, pts[i], b));
    cur = b;
  }
  path.add(new THREE.LineCurve3(cur, pts[pts.length - 1]));
  const rod = mesh(new THREE.TubeGeometry(path, 240, 0.055, 20, false), M.steel, 'varilla');
  const hang = new THREE.Vector3(0, h * 2 / 3 + 0.62, 0);
  swing.position.copy(hang);
  const inner = new THREE.Group();
  inner.position.copy(hang).negate();
  inner.add(rod);
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const cap = mesh(new THREE.SphereGeometry(0.055, 16, 12), M.steel, 'varilla');
    cap.position.copy(p); inner.add(cap);
  }
  // cordón rojo y agarre de madera: tocarlo apaga el sonido
  const loopTop = top.clone().add(new THREE.Vector3(0, -0.05, 0));
  inner.add(cylinderBetween(loopTop.clone().add(new THREE.Vector3(-0.05, 0, 0.06)), hang, 0.014, M.leather, 'mano', 6));
  inner.add(cylinderBetween(loopTop.clone().add(new THREE.Vector3(0.05, 0, -0.06)), hang, 0.014, M.leather, 'mano', 6));
  const knob = mesh(new THREE.SphereGeometry(0.16, 32, 24), M.redWood, 'mano');
  knob.position.copy(hang).add(new THREE.Vector3(0, 0.1, 0));
  inner.add(knob, ring(0.07, 0.022, M.gold, 'mano', hang.y - 0.03));
  swing.add(inner);
  group.add(swing);

  // batidor
  const beater = new THREE.Group();
  const bRod = cylinderBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.95, 0), 0.03, M.steel, undefined, 12);
  const grip = lathe(smooth([[0.03, 0.9], [0.055, 0.96], [0.05, 1.3], [0.06, 1.42], [0.0, 1.45]], 20), M.woodRose, { seg: 20 });
  beater.add(bRod, grip);
  beater.position.set(0.42, -0.2, 0.2);
  beater.rotation.z = 0.5;
  group.add(beater);

  const sw = new Spring(26, 1.6), bt = new Spring(320, 16), shimmer = new Spring(700, 5);
  const ringing = new Set();
  let muted = false;

  return {
    id: 'triangulo', name: 'Triángulo', hint: 'Toca la varilla. Sostén el agarre rojo para apagarlo',
    group, sounds: ['triangulo', 'triangulo_mudo'], defaultZone: 'varilla', elevation: 4,
    hit(zone, info) {
      if (zone === 'mano') {
        muted = true;
        ringing.forEach((v) => v.stop(0.08)); ringing.clear();
        buzz(5);
        return;
      }
      const v = audio.play(muted ? 'triangulo_mudo' : 'triangulo', { gain: 0.62 + 0.3 * info.strength, wet: 1.3 });
      if (v && !muted) {
        ringing.add(v);
        setTimeout(() => ringing.delete(v), 4600);
      }
      sw.kick(0.9); bt.x = -0.34; bt.v = 2; shimmer.kick(10);
      if (info.point) stage.ripple(info.point, '#e9f4ff', 0.42);
      buzz(8);
    },
    release(zone) { if (zone === 'mano') muted = false; },
    leave() { muted = false; },
    update(dt, t) {
      swing.rotation.z = sw.step(dt) * 0.08 + Math.sin(t * 0.8) * 0.01;
      swing.rotation.y = shimmer.step(dt) * 0.004;
      beater.rotation.z = 0.5 + 0.34 + bt.step(dt);
    },
  };
}

export function claves({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(0.11, 1.75, 12, 32);
  const lower = mesh(geo, M.woodRose, 'clave');
  lower.rotation.z = Math.PI / 2 - 0.22;
  lower.position.set(0, -0.25, 0);
  const pivot = new THREE.Group();
  const upper = mesh(geo, M.woodRose, 'clave');
  upper.position.y = 0.95;          // gira desde la punta que sostiene la mano
  pivot.add(upper);
  pivot.position.set(0.5, -0.95, 0.22);
  pivot.rotation.order = 'ZXY';
  pivot.rotation.z = 0.5;
  group.add(lower, pivot);
  const sp = new Spring(300, 15), body = new Spring(400, 14);
  const rest = 0.2;

  return {
    id: 'claves', name: 'Claves', hint: 'Toca para marcar el ritmo',
    group, sounds: ['claves'], defaultZone: 'clave', elevation: 12,
    hit(zone, info) {
      audio.play('claves', { gain: 0.8 + 0.2 * info.strength, wet: 1.2 });
      sp.x = -rest; sp.v = 2.5; body.kick(-2.5);
      const p = new THREE.Vector3(0.05, -0.22, 0.12);
      stage.ripple(group.localToWorld(p), '#ffe9b0', 0.4);
      buzz(10);
    },
    update(dt, t) {
      pivot.rotation.x = rest + sp.step(dt);
      lower.position.y = -0.25 + body.step(dt) * 0.02;
      group.rotation.y = Math.sin(t * 0.5) * 0.05;
    },
  };
}

export function flautica({ audio, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const profile = [
    [0.0, 0.0], [0.14, 0.0], [0.178, 0.03], [0.17, 0.1], [0.132, 0.24], [0.13, 0.32],
    [0.158, 0.35], [0.158, 0.41], [0.128, 0.44],
    [0.124, 0.6], [0.14, 1.95],
    [0.168, 1.98], [0.172, 2.04], [0.172, 2.14], [0.15, 2.18],
    [0.152, 2.3], [0.15, 2.62], [0.13, 2.82], [0.105, 3.0], [0.085, 3.04], [0.0, 3.04],
  ];
  tilt.add(lathe(profile, M.woodHoney, { zone: 'flauta', seg: 48 }));
  // anillos de marfil en las uniones
  tilt.add(lathe([[0.16, 0.345], [0.166, 0.36], [0.166, 0.4], [0.16, 0.415]], M.ivory, { seg: 48 }));
  tilt.add(lathe([[0.172, 1.99], [0.18, 2.02], [0.18, 2.12], [0.172, 2.15]], M.ivory, { seg: 48 }));
  tilt.add(lathe([[0.108, 2.98], [0.092, 3.03], [0.0, 3.045]], M.ivory, { seg: 32 }));
  // ventana por donde corta el aire
  const win = mesh(new THREE.BoxGeometry(0.1, 0.13, 0.04), M.black);
  win.position.set(0, 2.52, 0.136);
  tilt.add(win);
  const lip = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.03), M.ivory);
  lip.position.set(0, 2.43, 0.138); lip.rotation.x = -0.5;
  tilt.add(lip);

  const holes = [];
  const holeGeo = new THREE.CircleGeometry(0.036, 24);
  const fillGeo = new THREE.SphereGeometry(0.05, 20, 14);
  const glow = new THREE.MeshStandardMaterial({ color: '#f0c558', emissive: '#f0a030', emissiveIntensity: 1.4, roughness: 0.4 });
  for (let i = 0; i < 7; i++) {
    const y = 0.72 + i * 0.165 + (i > 3 ? 0.06 : 0);
    const r = 0.124 + (y - 0.6) / 1.35 * 0.016;
    const hole = mesh(holeGeo, M.black);
    hole.position.set(0, y, r + 0.002);
    const fill = mesh(fillGeo, glow);
    fill.position.set(0, y, r + 0.005); fill.scale.z = 0.45; fill.visible = false;
    tilt.add(hole, fill);
    holes.push(fill);
  }
  tilt.position.set(0.95, -1.2, 0);
  tilt.rotation.z = 0.62;
  tilt.rotation.y = -0.15;

  // do mayor, de do5 a do6: alcanza para los villancicos
  const notes = [
    ['Do', 'flauta_C5', 0], ['Re', 'flauta_C5', 2], ['Mi', 'flauta_E5', 0], ['Fa', 'flauta_E5', 1],
    ['Sol', 'flauta_A5', -2], ['La', 'flauta_A5', 0], ['Si', 'flauta_A5', 2], ['Do', 'flauta_C6', 0],
  ];
  // las grabaciones no vienen igual de fuertes (medido en LUFS): se emparejan aquí
  const LEVEL = { flauta_C5: 0.52, flauta_E5: 1.2, flauta_A5: 0.95, flauta_C6: 0.46 };
  const voices = new Map(); // nota -> { v, timer }
  const silence = (i, release) => {
    const cur = voices.get(i);
    if (!cur) return;
    clearTimeout(cur.timer);
    cur.v.stop(release);
    voices.delete(i);
  };
  const bob = new Spring(260, 12);
  const show = () => {
    const top = Math.max(-1, ...voices.keys());
    // cada nota más aguda destapa un hueco desde abajo
    holes.forEach((f, i) => { f.visible = top >= 0 && i >= top; });
  };

  return {
    id: 'flautica', name: 'Flautica', short: 'Flauta', hint: 'Mantén presionada cada nota',
    group, sounds: ['flauta_C5', 'flauta_E5', 'flauta_A5', 'flauta_C6'], defaultZone: 'flauta', elevation: 4,
    pads: notes.map(([label], i) => ({ label, sub: i === 7 ? 'agudo' : '' })),
    padDown(i) {
      const [, sample, st] = notes[i];
      const rate = semis(st), gain = 0.42 * LEVEL[sample];
      silence(i, 0.03);
      // La grabación dura 3,2 s. Para sostener la nota, antes de que se acabe entra otra
      // toma desde la parte estable y se cruzan.
      const blow = (first) => {
        const v = audio.play(sample, { gain: first ? gain : 0.0001, rate, humanize: 0, wet: 1.3, offset: first ? 0.03 : 0.6 });
        if (!v) return;
        if (!first) v.gain.setTargetAtTime(gain, v.ctx.currentTime, 0.07);
        voices.get(i)?.v.stop(0.3);
        voices.set(i, { v, timer: setTimeout(() => blow(false), (first ? 2200 : 1700) / rate) });
      };
      blow(true);
      bob.kick(2.2); show(); buzz(5);
    },
    padUp(i) { silence(i, 0.1); show(); },
    hit() { /* la flauta se toca con las notas */ },
    leave() { [...voices.keys()].forEach((i) => silence(i, 0.05)); show(); },
    update(dt, t) {
      tilt.position.y = -1.2 + bob.step(dt) * 0.02 + Math.sin(t * 1.2) * 0.012;
    },
  };
}
