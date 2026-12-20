// Guacharaca, triángulo, claves y flautica.
import * as THREE from 'three';
import { Spring, ScrapeTracker, semis, pickHole, Fingering } from '../gestures.js';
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

export function flautica({ audio, stage, M, buzz, ui }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  // Flauta dulce: pie, cuerpo largo con ocho huecos y cabeza con la ventana.
  const LEN = 4.08, N = 8, PITCH = 0.36;
  const holeY = (i) => 0.62 + i * PITCH + (i > 3 ? 0.14 : 0); // espacio entre las dos manos
  const radiusAt = (y) => 0.172 + (y - 0.6) / 2.86 * 0.018;
  const profile = [
    [0.0, 0.0], [0.19, 0.0], [0.236, 0.03], [0.226, 0.1], [0.186, 0.24], [0.18, 0.32],
    [0.21, 0.35], [0.21, 0.41], [0.178, 0.44],
    [0.172, 0.6], [0.19, 3.46],
    [0.222, 3.49], [0.228, 3.53], [0.228, 3.6], [0.2, 3.64],
    [0.202, 3.72], [0.2, 3.84], [0.172, 3.95], [0.14, 4.04], [0.112, 4.07], [0.0, 4.08],
  ];
  tilt.add(lathe(profile, M.woodHoney, { zone: 'flauta', seg: 56 }));
  // anillos de marfil en las uniones
  tilt.add(lathe([[0.212, 0.345], [0.219, 0.36], [0.219, 0.4], [0.212, 0.415]], M.ivory, { seg: 56 }));
  tilt.add(lathe([[0.228, 3.5], [0.237, 3.525], [0.237, 3.605], [0.228, 3.63]], M.ivory, { seg: 56 }));
  tilt.add(lathe([[0.146, 4.025], [0.118, 4.07], [0.0, 4.086]], M.ivory, { seg: 32 }));
  // ventana por donde corta el aire
  const win = mesh(new THREE.BoxGeometry(0.13, 0.15, 0.05), M.black);
  win.position.set(0, 3.76, 0.182);
  tilt.add(win);
  const lip = mesh(new THREE.BoxGeometry(0.13, 0.055, 0.035), M.ivory);
  lip.position.set(0, 3.665, 0.186); lip.rotation.x = -0.5;
  tilt.add(lip);

  // Los huecos siguen la curva del tubo: un disco plano se vería flotando. Van en anillos
  // concéntricos porque un disco de un solo abanico queda recto y la madera se asoma.
  const wrap = (geo, R) => {
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sqrt(R * R - pos.getX(k) ** 2) - R);
    geo.computeVertexNormals();
    return geo;
  };
  // mate: un hueco no refleja la luz del cuarto
  const dark = new THREE.MeshBasicMaterial({ color: '#0b0705' });
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false });
  const fills = [];
  for (let i = 0; i < N; i++) {
    const y = holeY(i), r = radiusAt(y);
    const rim = mesh(wrap(new THREE.RingGeometry(0.064, 0.086, 40, 3), r), M.woodDark);
    rim.position.set(0, y, r + 0.003);
    const hole = mesh(wrap(new THREE.RingGeometry(0.0005, 0.068, 40, 8), r), dark);
    hole.position.set(0, y, r + 0.004);
    const fill = mesh(wrap(new THREE.RingGeometry(0.0005, 0.084, 40, 8), r), glow);
    fill.position.set(0, y, r + 0.007); fill.visible = false;
    for (const m of [rim, hole, fill]) { m.castShadow = false; tilt.add(m); }
    fills.push(fill);
  }

  // Tres posturas: de vitrina para la miniatura, parada o acostada para tocar.
  let playing = false, geom = null;
  const layout = (aspect) => {
    playing = aspect != null;
    if (!playing) tilt.rotation.set(0, -0.15, 0.62);
    else if (aspect > 1) tilt.rotation.set(0, 0, -Math.PI / 2); // boquilla a la derecha: graves a la izquierda
    else tilt.rotation.set(0, 0, 0);                             // boquilla arriba, como una flauta dulce
    tilt.position.copy(new THREE.Vector3(0, LEN / 2, 0).applyEuler(tilt.rotation)).negate();
    geom = null;
  };
  layout(null);
  const world = (x, y, z = 0) => tilt.localToWorld(new THREE.Vector3(x, y, z));
  const screen = (i, dx = 0) => stage.project(world(dx, holeY(i), radiusAt(holeY(i))));

  // do mayor, de do5 a do6: alcanza para los villancicos. El hueco 0 es el más lejano a la boquilla.
  const notes = [
    ['Do', 'flauta_C5', 0], ['Re', 'flauta_C5', 2], ['Mi', 'flauta_E5', 0], ['Fa', 'flauta_E5', 1],
    ['Sol', 'flauta_A5', -2], ['La', 'flauta_A5', 0], ['Si', 'flauta_A5', 2], ['Do', 'flauta_C6', 0],
  ];
  // las grabaciones no vienen igual de fuertes (medido en LUFS): se emparejan aquí
  const LEVEL = { flauta_C5: 0.52, flauta_E5: 1.2, flauta_A5: 0.95, flauta_C6: 0.46 };

  // Un dedo en cualquier punto de la franja de un hueco lo tapa: se mide a lo largo de la flauta.
  const holeAt = (x, y, prev) => {
    if (!geom) {
      tilt.updateWorldMatrix(true, false);
      const a = screen(0), b = screen(N - 1);
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const along = (p) => (p.x - a.x) * u.x + (p.y - a.y) * u.y;
      geom = { along, centers: notes.map((_, i) => along(screen(i))) };
    }
    return pickHole(geom.along({ x, y }), geom.centers, prev);
  };

  const fingers = new Fingering();
  let cur = null, retried = 0; // cur: { hole, v, timer }
  const light = (hole) => {
    fills.forEach((f, i) => { f.visible = i === hole; });
    ui.mark(hole);
  };
  // tongued: nota nueva con su ataque. Si no, entra ligada desde la parte estable del sonido.
  const sound = (hole, tongued) => {
    if (hole === (cur?.hole ?? -1)) return;
    if (cur) { clearTimeout(cur.timer); cur.v?.stop(tongued ? 0.04 : 0.09); }
    cur = null;
    light(hole);
    if (hole < 0) return;
    const [, sample, st] = notes[hole];
    const rate = semis(st), gain = 0.42 * LEVEL[sample];
    const me = cur = { hole, v: null, timer: 0 };
    // La grabación dura 3,2 s. Para sostener la nota, antes de que se acabe entra otra
    // toma desde la parte estable y se cruzan.
    const blow = (attack, fade) => {
      if (cur !== me) return;
      const v = audio.play(sample, { gain: attack ? gain : 0.0001, rate, humanize: 0, wet: 1.3, offset: attack ? 0.03 : 0.6 });
      if (!v) { cur = null; light(-1); return; }
      if (!attack) v.gain.setTargetAtTime(gain, v.ctx.currentTime, fade);
      me.v?.stop(0.3);
      me.v = v;
      me.timer = setTimeout(() => blow(false, 0.07), (attack ? 2200 : 1700) / rate);
    };
    blow(tongued, 0.025);
  };

  return {
    id: 'flautica', name: 'Flautica', short: 'Flauta', hint: 'Cada hueco es una nota. Tapa uno y suena',
    group, sounds: ['flauta_C5', 'flauta_E5', 'flauta_A5', 'flauta_C6'], defaultZone: 'flauta', elevation: 3,
    full: true, // ocupa toda la pantalla: sin título ni carrusel mientras se toca
    get pad() { return playing ? 1 : undefined; },
    layout,
    view() {
      if (!playing) return null;
      tilt.updateWorldMatrix(true, false);
      const lo = holeY(0) - PITCH * 0.6, hi = 3.86; // del último hueco a la ventana de la boquilla
      return new THREE.Box3().setFromPoints([world(-0.5, lo, -0.2), world(0.5, lo, 0.2), world(-0.5, hi, -0.2), world(0.5, hi, 0.2)]);
    },
    marks() {
      tilt.updateWorldMatrix(true, false);
      return notes.map(([label], i) => ({ ...screen(i, 0.44), label, sub: i === N - 1 ? 'agudo' : '' }));
    },
    touchDown(id, x, y) {
      const h = holeAt(x, y, -1);
      if (h < 0) return;
      sound(fingers.down(id, h), true);
      buzz(5);
    },
    touchMove(id, x, y) {
      const prev = fingers.holeOf(id);
      if (prev < 0) {
        // el dedo cayó fuera de los huecos (la boquilla) y ahora llega a uno
        const h = holeAt(x, y, -1);
        if (h >= 0) sound(fingers.down(id, h), true);
        return;
      }
      const h = holeAt(x, y, prev);
      if (h !== prev) sound(fingers.move(id, h), false);
    },
    touchUp(id) { sound(fingers.up(id), false); },
    hit() { /* la flauta se toca con los huecos */ },
    // para pruebas: dónde queda cada hueco en la pantalla
    holes() { tilt.updateWorldMatrix(true, false); return notes.map((_, i) => screen(i)); },
    get sounding() { return cur?.hole ?? -1; },
    leave() { fingers.clear(); sound(-1, false); },
    update(dt, t) {
      // Un hueco tapado que no pudo sonar (el audio venía dormido tras bloquear la pantalla)
      // se vuelve a intentar mientras el dedo siga puesto.
      if (!cur && fingers.hole >= 0 && t - retried > 0.12) { retried = t; sound(fingers.hole, true); }
    },
  };
}
