// Vientos de notas: flautica, quena y trompeta. Los tres se tocan igual: el instrumento
// ocupa toda la pantalla a lo largo y cada franja es una nota que suena mientras el dedo
// la tapa. Aquí está lo que comparten; cada uno pone su figura, sus notas y su voz.
import * as THREE from 'three';
import { semis, pickHole, Fingering } from '../gestures.js';
import { lathe, smooth, mesh, ring, cylinderBetween } from '../parts.js';

/**
 * @param cfg.tilt     grupo que se acomoda a la pantalla; el instrumento va a lo largo de su eje Y
 * @param cfg.center   punto del instrumento que queda en el centro
 * @param cfg.notes    [etiqueta, grabación, semitonos, nota al pie] de la más grave a la más aguda
 * @param cfg.at       (i) => punto local de la nota i; cfg.markAt, dónde va su nombre
 * @param cfg.level    volumen de cada grabación, para que todas las notas suenen parejas
 * @param cfg.voice    cómo se sostiene la nota: la grabación se acaba y entra otra toma cruzada
 * @param cfg.view     franja que debe llenar la pantalla: { x0, x1, lo, hi, z }, o una función
 *                     que la da según el celular esté acostado o parado
 */
export function wind({ audio, stage, buzz, ui }, cfg) {
  const { group, tilt, notes, at, markAt = at, level, view, poses } = cfg;
  const voice = { wet: 1.3, attackAt: 0.03, loopAt: 0.6, first: 2200, next: 1700, ...cfg.voice };
  const N = notes.length;

  // Tres posturas: de vitrina para la miniatura, parada o acostada para tocar.
  let playing = false, wide = false, geom = null;
  const layout = (aspect) => {
    playing = aspect != null;
    wide = playing && aspect > 1;
    tilt.rotation.set(...(!playing ? poses.show : aspect > 1 ? poses.wide : poses.tall));
    tilt.position.copy(new THREE.Vector3(...cfg.center).applyEuler(tilt.rotation)).negate();
    geom = null;
  };
  layout(null);
  const world = (x, y, z = 0) => tilt.localToWorld(new THREE.Vector3(x, y, z));
  const screen = (p) => stage.project(tilt.localToWorld(p.clone()));

  // Un dedo en cualquier punto de la franja de una nota la toca: se mide a lo largo del instrumento.
  const holeAt = (x, y, prev) => {
    if (!geom) {
      tilt.updateWorldMatrix(true, false);
      const a = screen(at(0)), b = screen(at(N - 1));
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const along = (p) => (p.x - a.x) * u.x + (p.y - a.y) * u.y;
      geom = { along, centers: notes.map((_, i) => along(screen(at(i)))) };
    }
    return pickHole(geom.along({ x, y }), geom.centers, prev);
  };

  const fingers = new Fingering();
  let cur = null, retried = 0; // cur: { hole, v, timer }
  const light = (hole) => {
    cfg.light?.(hole);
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
    const rate = semis(st), gain = level[sample];
    const me = cur = { hole, v: null, timer: 0 };
    // Para sostener la nota, antes de que la grabación se acabe entra otra toma desde la
    // parte estable y se cruzan.
    const blow = (attack, fade) => {
      if (cur !== me) return;
      const v = audio.play(sample, { gain: attack ? gain : 0.0001, rate, humanize: 0, wet: voice.wet, offset: attack ? voice.attackAt : voice.loopAt });
      // el audio se durmió con la nota puesta: la toma vieja no debe seguir sola al despertar
      if (!v) { me.v?.stop(0.05); cur = null; light(-1); return; }
      if (!attack) v.gain.setTargetAtTime(gain, v.ctx.currentTime, fade);
      me.v?.stop(0.3);
      me.v = v;
      me.timer = setTimeout(() => blow(false, 0.07), (attack ? voice.first : voice.next) / rate);
    };
    blow(tongued, 0.025);
  };

  return {
    id: cfg.id, name: cfg.name, short: cfg.short, hint: cfg.hint,
    group, sounds: [...new Set(notes.map((n) => n[1]))], defaultZone: cfg.id, elevation: 3,
    full: true, // ocupa toda la pantalla: sin título ni carrusel mientras se toca
    get pad() { return playing ? 1 : undefined; },
    layout,
    view() {
      if (!playing) return null;
      tilt.updateWorldMatrix(true, false);
      const { x0, x1, lo, hi, z = 0.2 } = typeof view === 'function' ? view(wide) : view;
      return new THREE.Box3().setFromPoints([world(x0, lo, -z), world(x1, lo, z), world(x0, hi, -z), world(x1, hi, z)]);
    },
    marks() {
      tilt.updateWorldMatrix(true, false);
      return notes.map(([label, , , sub], i) => ({ ...screen(markAt(i)), label, sub: sub || '' }));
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
        // el dedo cayó fuera de las notas (la boquilla) y ahora llega a una
        const h = holeAt(x, y, -1);
        if (h >= 0) sound(fingers.down(id, h), true);
        return;
      }
      const h = holeAt(x, y, prev);
      if (h !== prev) sound(fingers.move(id, h), false);
    },
    touchUp(id) { sound(fingers.up(id), false); },
    hit() { /* se toca con las notas */ },
    // para pruebas: dónde queda cada nota en la pantalla
    holes() { tilt.updateWorldMatrix(true, false); return notes.map((_, i) => screen(at(i))); },
    get sounding() { return cur?.hole ?? -1; },
    leave() { fingers.clear(); sound(-1, false); },
    update(dt, t) {
      // Una nota que no pudo sonar (el audio venía dormido tras bloquear la pantalla) se
      // vuelve a intentar mientras el dedo siga puesto.
      if (!cur && fingers.hole >= 0 && t - retried > 0.12) { retried = t; sound(fingers.hole, true); }
      cfg.update?.(dt, t);
    },
  };
}

/**
 * Huecos de un tubo. Siguen su curva: un disco plano se vería flotando. Van en anillos
 * concéntricos porque un disco de un solo abanico queda recto y la madera se asoma.
 * Devuelve los discos de luz, uno por hueco, que se encienden al tocar.
 */
function holes(tilt, ys, radiusAt, rimMat, size = 1) {
  const wrap = (geo, R) => {
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sqrt(R * R - pos.getX(k) ** 2) - R);
    geo.computeVertexNormals();
    return geo;
  };
  // mate: un hueco no refleja la luz del cuarto
  const dark = new THREE.MeshBasicMaterial({ color: '#0b0705' });
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false });
  return ys.map((y) => {
    const r = radiusAt(y);
    const rim = mesh(wrap(new THREE.RingGeometry(0.064 * size, 0.086 * size, 40, 3), r), rimMat);
    rim.position.set(0, y, r + 0.003);
    const hole = mesh(wrap(new THREE.RingGeometry(0.0005, 0.068 * size, 40, 8), r), dark);
    hole.position.set(0, y, r + 0.004);
    const fill = mesh(wrap(new THREE.RingGeometry(0.0005, 0.084 * size, 40, 8), r), glow);
    fill.position.set(0, y, r + 0.007); fill.visible = false;
    for (const m of [rim, hole, fill]) { m.castShadow = false; tilt.add(m); }
    return fill;
  });
}
const pipePoses = { show: [0, -0.15, 0.62], wide: [0, 0, -Math.PI / 2], tall: [0, 0, 0] };

export function flautica(ctx) {
  const { M } = ctx;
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
  const ys = Array.from({ length: N }, (_, i) => holeY(i));
  const fills = holes(tilt, ys, radiusAt, M.woodDark);

  // las grabaciones no vienen igual de fuertes (medido en LUFS): se emparejan aquí
  const LEVEL = { flauta_C5: 0.52, flauta_E5: 1.2, flauta_A5: 0.95, flauta_C6: 0.46 };
  return wind(ctx, {
    id: 'flautica', name: 'Flautica', short: 'Flauta', hint: 'Cada hueco es una nota. Tapa uno y suena',
    group, tilt, center: [0, LEN / 2, 0], poses: pipePoses,
    // do mayor, de do5 a do6: alcanza para los villancicos. El hueco 0 es el más lejano a la boquilla.
    notes: [
      ['Do', 'flauta_C5', 0], ['Re', 'flauta_C5', 2], ['Mi', 'flauta_E5', 0], ['Fa', 'flauta_E5', 1],
      ['Sol', 'flauta_A5', -2], ['La', 'flauta_A5', 0], ['Si', 'flauta_A5', 2], ['Do', 'flauta_C6', 0, 'agudo'],
    ],
    level: Object.fromEntries(Object.entries(LEVEL).map(([k, v]) => [k, 0.42 * v])),
    at: (i) => new THREE.Vector3(0, ys[i], radiusAt(ys[i])),
    markAt: (i) => new THREE.Vector3(0.44, ys[i], radiusAt(ys[i])),
    view: { x0: -0.5, x1: 0.5, lo: ys[0] - PITCH * 0.6, hi: 3.86 }, // del último hueco a la ventana de la boquilla
    light: (hole) => fills.forEach((f, i) => { f.visible = i === hole; }),
  });
}

export function quena(ctx) {
  const { M } = ctx;
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  // Caña con seis huecos al frente y la escotadura por donde se sopla.
  const LEN = 4.0, R = 0.2, N = 6, PITCH = 0.44;
  const holeY = (i) => 0.72 + i * PITCH + (i > 2 ? 0.2 : 0); // espacio entre las dos manos
  tilt.add(lathe([[0.15, 0.03], [0.165, 0.0], [R - 0.008, 0.0], [R, 0.03], [R, LEN - 0.02], [R - 0.01, LEN], [R - 0.04, LEN], [R - 0.045, LEN - 0.12]], M.cane, { zone: 'quena', seg: 48 }));
  const bore = new THREE.MeshBasicMaterial({ color: '#0b0705' });
  for (const y of [LEN - 0.1, 0.04]) { // el tubo es hueco por las dos puntas
    const d = mesh(new THREE.CircleGeometry(R - 0.042, 32), bore);
    d.rotation.x = y > 1 ? -Math.PI / 2 : Math.PI / 2;
    d.position.y = y; d.castShadow = false;
    tilt.add(d);
  }
  // escotadura: el corte en U del borde, al frente, por donde se sopla
  const cut = new THREE.CircleGeometry(0.085, 28, Math.PI, Math.PI);
  for (let k = 0, pos = cut.attributes.position; k < pos.count; k++) pos.setZ(k, Math.sqrt(R * R - pos.getX(k) ** 2) - R);
  const notch = mesh(cut, bore);
  notch.position.set(0, LEN + 0.002, R + 0.004); notch.castShadow = false;
  tilt.add(notch);
  // nudos de la caña y amarres de hilo, como las quenas de feria
  for (const y of [0.34, 2.02]) tilt.add(ring(R + 0.004, 0.013, M.woodDark, 'quena', y));
  const wraps = [[3.52, M.red], [3.59, M.gold], [3.66, M.green], [0.14, M.red], [0.21, M.gold]];
  for (const [y, mat] of wraps) tilt.add(lathe([[R + 0.001, y], [R + 0.012, y + 0.008], [R + 0.012, y + 0.052], [R + 0.001, y + 0.06]], mat, { seg: 40 }));
  const ys = Array.from({ length: N }, (_, i) => holeY(i));
  const fills = holes(tilt, ys, () => R, M.woodDark, 1.12);

  return wind(ctx, {
    id: 'quena', name: 'Quena', hint: 'Seis huecos, seis notas de los Andes. Tapa uno y suena',
    group, tilt, center: [0, LEN / 2, 0], poses: pipePoses,
    // la escala de cinco notas de la música andina: cualquier combinación suena bien
    notes: [
      ['La', 'quena_A4', 0], ['Do', 'quena_C5', 0], ['Re', 'quena_D5', 0],
      ['Mi', 'quena_E5', 0], ['Sol', 'quena_G5', 0], ['La', 'quena_A5', 0, 'agudo'],
    ],
    // emparejadas por sonoridad medida (LUFS) con las notas de la flautica
    level: { quena_A4: 0.25, quena_C5: 0.32, quena_D5: 0.26, quena_E5: 0.35, quena_G5: 0.26, quena_A5: 0.2 },
    voice: { wet: 1.5, attackAt: 0.02, loopAt: 0.9, first: 3700, next: 2900 },
    at: (i) => new THREE.Vector3(0, ys[i], R),
    markAt: (i) => new THREE.Vector3(0.5, ys[i], R),
    view: { x0: -0.55, x1: 0.55, lo: ys[0] - PITCH * 0.62, hi: LEN + 0.04 }, // del último hueco a la escotadura
    light: (hole) => fills.forEach((f, i) => { f.visible = i === hole; }),
  });
}

/** Tubo redondo que pasa por una lista de puntos. */
function tube(points, radius, mat, zone) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5);
  return mesh(new THREE.TubeGeometry(curve, points.length * 10, radius, 14, false), mat, zone);
}
const arc = (cx, cy, r, a0, a1, z, n = 8) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + (a1 - a0) * (i / n);
  return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
});

export function trompeta(ctx) {
  const { M } = ctx;
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  // A lo largo del eje Y: la campana abajo y la boquilla arriba. Los pistones miran a -X,
  // que queda arriba cuando el celular está acostado, y las teclas van del otro lado.
  const LEN = 4.2, TOP = -0.22, LOW = 0.22, ZF = 0.1, ZB = -0.1, r = 0.045;
  const brass = M.brass, silver = M.chrome;
  // tubo de la boquilla, bomba de afinación y vuelta hacia el tercer pistón
  tilt.add(tube([[TOP, 3.78, ZF], [TOP, 2.6, ZF], [TOP, 1.3, ZF], ...arc(0, 1.3, 0.22, Math.PI, 2 * Math.PI, ZF), [LOW, 1.7, ZF], [LOW, 2.02, ZF * 0.6], [0.08, 2.2, 0]], r, brass, 'trompeta'));
  // del primer pistón al codo de atrás y de ahí a la campana
  tilt.add(tube([[0.08, 2.9, 0], [LOW, 3.08, ZB * 0.6], [LOW, 3.42, ZB], ...arc(0, 3.42, 0.22, 0, Math.PI, ZB), [TOP, 2.6, ZB], [TOP, 1.5, ZB]], r, brass, 'trompeta'));
  // del borde hacia el tubo: el torno saca las caras hacia afuera si el perfil sube
  const flare = smooth([[0.56, 0.0], [0.4, 0.1], [0.24, 0.32], [0.14, 0.62], [0.085, 0.95], [r + 0.012, 1.25], [r, 1.56]], 40);
  const bell = lathe(flare, brass, { zone: 'trompeta', seg: 64 });
  const inside = lathe(flare.map(([rr, y]) => [Math.max(rr - 0.012, 0.01), y + 0.004]), new THREE.MeshStandardMaterial({ color: '#7a5a1c', metalness: 0.9, roughness: 0.45, side: THREE.BackSide }), { seg: 48 });
  inside.castShadow = false;
  const rim = ring(0.56, 0.02, brass, 'trompeta', 0.004);
  for (const m of [bell, inside, rim]) { m.position.x += TOP; m.position.z += ZB; tilt.add(m); }
  // boquilla plateada
  const mouth = lathe(smooth([[0.034, 3.72], [0.05, 3.8], [0.04, 3.94], [0.05, 4.02], [0.1, 4.11], [0.125, 4.17], [0.12, 4.2], [0.085, 4.2], [0.03, 4.12]], 30), silver, { zone: 'trompeta', seg: 32 });
  mouth.position.set(TOP, 0, ZF);
  tilt.add(mouth);
  // refuerzos entre los tubos
  for (const y of [1.62, 3.3]) tilt.add(cylinderBetween(new THREE.Vector3(TOP, y, 0), new THREE.Vector3(LOW, y, 0), 0.02, brass, 'trompeta', 8));
  // gancho del meñique
  const hook = mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 24, Math.PI * 1.5), brass, 'trompeta');
  hook.position.set(TOP - 0.1, 1.86, ZF); hook.rotation.z = Math.PI / 2;
  tilt.add(hook);

  // tres pistones: camisa, tapas y el botón de nácar que baja con cada nota
  const VY = [2.9, 2.55, 2.2]; // primero, segundo y tercero, desde la boquilla
  const sideways = (m) => { m.rotation.z = Math.PI / 2; return m; };
  const valves = VY.map((y) => {
    const casing = sideways(lathe([[0.0, -0.44], [0.09, -0.44], [0.115, -0.4], [0.115, 0.3], [0.09, 0.33], [0.0, 0.33]], brass, { zone: 'trompeta', seg: 32 }));
    casing.position.set(0, y, 0);
    for (const x of [-0.28, 0.4]) {
      const cap = sideways(lathe([[0.118, -0.03], [0.128, -0.02], [0.128, 0.02], [0.118, 0.03]], M.gold, { seg: 32 }));
      cap.position.set(x, y, 0);
      tilt.add(cap);
    }
    const piston = new THREE.Group();
    const stem = sideways(lathe([[0.0, 0], [0.028, 0], [0.028, 0.34], [0.0, 0.34]], silver, { seg: 16 }));
    stem.position.x = -0.3;
    const button = sideways(lathe(smooth([[0.0, 0.0], [0.07, 0.0], [0.1, 0.02], [0.1, 0.05], [0.07, 0.07], [0.0, 0.075]], 16), M.ivory, { seg: 32 }));
    button.position.x = -0.62;
    piston.add(stem, button);
    piston.position.y = y;
    tilt.add(casing, piston);
    return { piston, x: 0 };
  });
  for (let i = 0; i < 2; i++) tilt.add(cylinderBetween(new THREE.Vector3(0.06, VY[i] - 0.1, 0), new THREE.Vector3(0.06, VY[i + 1] + 0.1, 0), 0.04, brass, 'trompeta', 10));

  // regleta de ocho teclas: una por nota, de la grave (junto a la campana) a la aguda
  const N = 8, PX = 0.96, PITCH = 0.44, y0 = 0.56;
  const ys = Array.from({ length: N }, (_, i) => y0 + i * PITCH);
  const bar = mesh(new THREE.CapsuleGeometry(0.2, ys[N - 1] - ys[0], 10, 24), M.brown, 'trompeta');
  bar.scale.z = 0.3;
  bar.position.set(PX, (ys[0] + ys[N - 1]) / 2, -0.02);
  tilt.add(bar);
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false });
  const felt = new THREE.MeshStandardMaterial({ color: '#15100c', roughness: 0.85 });
  const fills = ys.map((y) => {
    const edge = mesh(new THREE.TorusGeometry(0.15, 0.016, 10, 40), M.gold, 'trompeta');
    const face = mesh(new THREE.CircleGeometry(0.15, 40), felt, 'trompeta');
    const fill = mesh(new THREE.CircleGeometry(0.146, 40), glow);
    fill.visible = false;
    for (const [m, z] of [[edge, 0.05], [face, 0.046], [fill, 0.052]]) { m.position.set(PX, y, z); m.castShadow = false; tilt.add(m); }
    return fill;
  });

  // Qué pistones baja cada nota en una trompeta de verdad (do, re, mi, fa, sol, la, si, do).
  const FINGERS = [[], [0, 2], [0, 1], [0], [], [0, 1], [1], []];
  let down = [];
  return wind(ctx, {
    id: 'trompeta', name: 'Trompeta', hint: 'Cada tecla es una nota. Mantén el dedo y suena',
    group, tilt, center: [0.14, LEN / 2, 0],
    poses: { show: [0.1, -0.5, 0.95], wide: [0, 0, -Math.PI / 2], tall: [0, 0, 0] },
    // do mayor de do4 a do5, una octava por debajo de la flautica
    notes: [
      ['Do', 'trompeta_C4', 0], ['Re', 'trompeta_C4', 2], ['Mi', 'trompeta_Eb4', 1], ['Fa', 'trompeta_Eb4', 2],
      ['Sol', 'trompeta_G4', 0], ['La', 'trompeta_G4', 2], ['Si', 'trompeta_Bb4', 1], ['Do', 'trompeta_Bb4', 2],
    ],
    level: { trompeta_C4: 0.4, trompeta_Eb4: 0.39, trompeta_G4: 0.3, trompeta_Bb4: 0.31 },
    voice: { wet: 1.1, attackAt: 0, loopAt: 0.8, first: 3500, next: 2800 },
    at: (i) => new THREE.Vector3(PX, ys[i], 0.05),
    // el botón de volver queda en la esquina: parado, la boquilla baja para no meterse debajo;
    // acostado, la campana se corre para no tocarlo
    view: (wide) => (wide ? { x0: -0.82, x1: 1.2, lo: -0.3, hi: LEN, z: 0.3 } : { x0: -0.82, x1: 1.2, lo: 0.0, hi: LEN + 0.3, z: 0.3 }),
    light: (hole) => {
      fills.forEach((f, i) => { f.visible = i === hole; });
      down = hole < 0 ? [] : FINGERS[hole];
    },
    update(dt) {
      valves.forEach((v, i) => {
        v.x += ((down.includes(i) ? 0.2 : 0) - v.x) * Math.min(1, dt * 28);
        v.piston.position.x = v.x;
      });
    },
  });
}
