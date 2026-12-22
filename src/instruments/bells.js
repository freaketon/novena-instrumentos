// Campanas y cencerro.
import * as THREE from 'three';
import { Spring } from '../gestures.js';
import { lathe, smooth, mesh, ring, stick, cylinderBetween } from '../parts.js';

/** Tronco de pirámide de base rectangular, abierto arriba y abajo. Ancho en X, fondo en Z. */
function frustum(top, bottom, h, mat, zone) {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, h, 4, 1, true).rotateY(Math.PI / 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [w, d] = pos.getY(i) > 0 ? top : bottom;
    pos.setX(i, pos.getX(i) * w);
    pos.setZ(i, pos.getZ(i) * d);
  }
  g.computeVertexNormals();
  return mesh(g, mat, zone);
}

export function cencerro({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  // lámina de bronce con las caras planas, la boca abierta y el borde pulido
  const copper = new THREE.MeshStandardMaterial({ color: '#c08a3c', metalness: 1, roughness: 0.38, flatShading: true });
  const inside = new THREE.MeshStandardMaterial({ color: '#1c1209', metalness: 0.4, roughness: 0.85, side: THREE.BackSide, flatShading: true });
  const edge = new THREE.MeshStandardMaterial({ color: '#f0c558', metalness: 1, roughness: 0.18, flatShading: true });
  const H = 1.5, mouth = [1.24, 0.78], mid = [0.93, 0.6], top = [0.62, 0.42];
  const bell = new THREE.Group();
  const lower = frustum(mid, mouth, H / 2, copper, 'boca');
  lower.position.y = -H / 4;
  const upper = frustum(top, mid, H / 2, copper, 'cuerpo');
  upper.position.y = H / 4;
  const inner = frustum([top[0] - 0.04, top[1] - 0.04], [mouth[0] - 0.04, mouth[1] - 0.04], H, inside);
  inner.castShadow = false;
  const lip = frustum([mouth[0] + 0.015, mouth[1] + 0.015], [mouth[0] + 0.04, mouth[1] + 0.04], 0.07, edge, 'boca');
  lip.position.y = -H / 2 + 0.035;
  const cap = mesh(new THREE.BoxGeometry(top[0], 0.03, top[1]), copper, 'cuerpo');
  cap.position.y = H / 2;
  // costura soldada a lo largo de las caras angostas y asa para sostenerlo
  for (const s of [-1, 1]) {
    bell.add(cylinderBetween(new THREE.Vector3(s * top[0] / 2, H / 2, 0), new THREE.Vector3(s * mouth[0] / 2, -H / 2 + 0.06, 0), 0.016, edge, undefined, 6));
  }
  const loop = mesh(new THREE.TorusGeometry(0.2, 0.032, 10, 28, Math.PI), M.steel, 'cuerpo');
  loop.position.y = H / 2;
  bell.add(lower, upper, inner, lip, cap, loop);
  tilt.add(bell);

  // baqueta: gira desde el mango y cae sobre la cara ancha, cerca de la boca
  const L = 1.5, pivot = new THREE.Group();
  const st = stick(L, M.woodLight, M.woodLight, 0.04);
  st.position.y = -L; // la punta queda hacia la boca
  pivot.add(st);
  pivot.position.set(0.1, 0.92, 0.74);
  tilt.add(pivot);
  // acostado, como se sostiene para tocar: la boca hacia la derecha y un poco hacia quien mira
  tilt.rotation.set(0.3, -0.95, 1.12);

  const swing = new Spring(300, 16), body = new Spring(380, 9);
  const rest = 0.3, touch = 0.24;
  const strike = (zone, strength, point) => {
    const open = zone !== 'cuerpo';
    audio.play(open ? 'cencerro' : 'cencerro_tapa', { gain: (open ? 0.6 : 0.75) + 0.4 * strength, humanize: 0.006, wet: 0.9 });
    // la baqueta apunta a donde se tocó: abajo la boca, arriba el cuerpo
    pivot.position.y = open ? 0.92 : 1.45;
    swing.x = -rest; swing.v = 3;
    body.kick(open ? 2.4 : 1.2);
    stage.ripple(point || tilt.localToWorld(new THREE.Vector3(0.1, open ? -0.5 : 0.1, 0.36)), '#ffd9a0', 0.42);
    buzz(open ? 10 : 6);
  };

  return {
    id: 'cencerro', name: 'Cencerro', hint: 'Golpea al aire con el celular o toca el cencerro',
    hintTouch: 'Cerca de la boca suena abierto; junto al asa, seco', shakeMode: 'golpe',
    group, sounds: ['cencerro', 'cencerro_tapa'], defaultZone: 'boca', elevation: 12,
    hit(zone, info) { strike(zone, info.strength, info.missed ? null : info.point); },
    shake(ev) { strike('boca', ev.intensity, null); return 'boca'; },
    update(dt, t) {
      pivot.rotation.x = touch - (rest + swing.step(dt));
      const w = body.step(dt);
      bell.rotation.x = w * 0.012;
      bell.position.z = -Math.abs(w) * 0.004;
      group.rotation.y = Math.sin(t * 0.5) * 0.04;
    },
  };
}

export function campanas({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const rack = new THREE.Group();
  group.add(rack);
  // travesaño torneado con mango: las tres campanas cuelgan de él
  const W = 1.62, Y = 1.0;
  const beam = lathe(smooth([[0.0, -W - 0.06], [0.1, -W - 0.03], [0.075, -W + 0.1], [0.09, -W + 0.3], [0.085, 0], [0.09, W - 0.3], [0.075, W - 0.1], [0.1, W + 0.03], [0.0, W + 0.06]], 48), M.woodDark, { zone: 'barra', seg: 32 });
  beam.rotation.z = Math.PI / 2;
  beam.position.y = Y;
  rack.add(beam);
  for (const s of [-1, 1]) {
    const cap = ring(0.094, 0.022, M.gold, 'barra');
    cap.rotation.z = Math.PI / 2;
    cap.position.set(s * (W - 0.02), Y, 0);
    rack.add(cap);
  }
  const handle = lathe(smooth([[0.07, 0.0], [0.085, 0.06], [0.06, 0.2], [0.075, 0.5], [0.09, 0.78], [0.1, 0.9], [0.075, 1.0], [0.0, 1.03]], 40), M.woodDark, { zone: 'barra', seg: 32 });
  handle.position.y = Y + 0.06;
  rack.add(handle, ring(0.09, 0.02, M.gold, 'barra', Y + 0.11));

  const dark = new THREE.MeshStandardMaterial({ color: '#3b2a10', metalness: 0.7, roughness: 0.6, side: THREE.BackSide });
  // bronce satinado: una campana lisa y muy pulida solo refleja la noche y se ve apagada
  const bronze = new THREE.MeshStandardMaterial({ color: '#f0c558', metalness: 1, roughness: 0.3 });
  // de la boca a la corona: el torno saca las caras hacia afuera si el perfil sube
  const profile = smooth([[0.6, -0.9], [0.57, -0.87], [0.47, -0.79], [0.385, -0.66], [0.33, -0.5], [0.3, -0.32], [0.265, -0.16], [0.2, -0.06], [0.1, -0.012], [0.0, 0.0]], 44);
  // de la grande a la pequeña: mi, sol y do. Es una sola campana grabada, afinada a cada tamaño
  // el volumen de cada una sale de medir la salida: parejas entre sí y sin apretar el tope,
  // que en una campana se oye como suciedad
  const set = [[-1.02, 1.0, 0.605, 0.54], [0.06, 0.84, 0.72, 0.63], [0.98, 0.69, 0.96, 0.65]];
  const bells = set.map(([x, k, rate, level], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, Y - 0.1, 0);
    const strap = mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 20), M.leather, 'c' + i);
    strap.position.y = -0.02; strap.rotation.y = Math.PI / 2;
    const body = new THREE.Group();
    body.position.y = -0.13;
    body.scale.setScalar(k);
    const shell = lathe(profile, bronze, { zone: 'c' + i, seg: 64 });
    const hollow = lathe(profile.map(([r, y]) => [r * 0.965, y - 0.012]), dark, { seg: 48 });
    hollow.castShadow = false;
    const crown = lathe(smooth([[0.11, 0.0], [0.075, 0.02], [0.06, 0.06], [0.0, 0.07]], 12), M.brass, { zone: 'c' + i, seg: 24 });
    body.add(shell, hollow, crown, ring(0.305, 0.012, M.brass, 'c' + i, -0.32), ring(0.6, 0.016, M.brass, 'c' + i, -0.892));
    // badajo: se ve asomar bajo el borde y va atrasado respecto a la campana
    const clapper = new THREE.Group();
    clapper.position.y = -0.1;
    clapper.add(cylinderBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.8, 0), 0.018, M.steel, undefined, 8));
    const ball = mesh(new THREE.SphereGeometry(0.095, 20, 16), M.steel);
    ball.position.y = -0.86;
    clapper.add(ball);
    body.add(clapper);
    pivot.add(strap, body);
    rack.add(pivot);
    return { pivot, clapper, rate, level, k, swing: new Spring(60 / k, 2.2), lag: new Spring(90 / k, 3.2) };
  });

  const sway = new Spring(200, 12);
  const ringBell = (i, strength, dir, point) => {
    const b = bells[i];
    audio.play('campana', { gain: (0.5 + 0.45 * strength) * b.level, rate: b.rate, humanize: 0.004, wet: 1.5 });
    b.swing.kick(dir * (3.2 + 3 * strength));
    b.lag.kick(-dir * (5 + 4 * strength));
    sway.kick(dir * strength);
    stage.ripple(point || b.pivot.localToWorld(new THREE.Vector3(0, -0.75 * b.k, 0.5 * b.k)), '#ffe9b0', 0.4);
    buzz(8);
  };
  // al sacudir repican en vaivén: do, sol, mi, sol
  const order = [2, 1, 0, 1];
  let turn = 0, flip = 1;
  return {
    id: 'campanas', name: 'Campanas', hint: 'Sacude el celular o toca cada campana', hintTouch: 'Toca cada campana',
    group, sounds: ['campana'], defaultZone: 'c1', elevation: 6,
    hit(zone, info) {
      flip = -flip;
      // un dedo que cae al lado, o en la vara, toca la campana que tiene más cerca
      let i = zone?.[0] === 'c' ? +zone[1] : 1;
      if ((info.missed || zone?.[0] !== 'c') && info.x != null) {
        const far = bells.map((b) => Math.abs(stage.project(b.pivot.getWorldPosition(new THREE.Vector3())).x - info.x));
        i = far.indexOf(Math.min(...far));
      }
      ringBell(i, info.strength, flip, info.missed ? null : info.point);
    },
    shake(ev) { ringBell(order[turn++ % order.length], ev.intensity, ev.dir, null); },
    update(dt, t) {
      rack.rotation.z = sway.step(dt) * 0.02 + Math.sin(t * 0.7) * 0.008;
      for (const b of bells) {
        const a = b.swing.step(dt) * 0.11;
        b.pivot.rotation.z = a;
        b.clapper.rotation.z = b.lag.step(dt) * 0.1 - a * 0.5;
      }
    },
  };
}
