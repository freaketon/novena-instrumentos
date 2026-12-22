// Tambores: tamborcito, caja vallenata, congas y tambora.
import * as THREE from 'three';
import { Spring } from '../gestures.js';
import { lathe, smooth, mesh, ring, head, lacing, stick, cylinderBetween } from '../parts.js';

/** Hundimiento breve del parche al golpear. */
function headPulse(headMesh) {
  const s = new Spring(900, 16);
  return {
    kick: (v = 1) => s.kick(-2.2 * v),
    step(dt) { headMesh.position.y = headMesh.userData.y0 + s.step(dt) * 0.02; },
  };
}
const keepY = (m) => { m.userData.y0 = m.position.y; return m; };

/**
 * Par de baquetas que golpean alternadas. Cada una gira desde el mango,
 * que queda hacia quien toca, y la punta cae sobre el parche.
 */
function sticks(parent, mat, tipMat, { length = 1.5, y = 0.2, reach = 0.2, rest = 0.3, splay = 0.75, z = 0.05 } = {}) {
  const list = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    const s = stick(length, mat, tipMat);
    s.rotation.z = -side * Math.PI / 2; // cuerpo de la punta hacia el mango
    s.position.x = -side * length;      // el mango queda en el pivote
    pivot.add(s);
    const psi = -side * splay;
    pivot.position.set(side * (reach + length * Math.cos(splay)), y, z + length * Math.sin(splay));
    pivot.rotation.order = 'YZX';
    pivot.rotation.y = psi;
    parent.add(pivot);
    return { pivot, side, spring: new Spring(300, 16) };
  });
  let turn = 0;
  return {
    list,
    strike() { const s = list[turn++ % 2]; s.spring.x = -rest; s.spring.v = 3; return s; },
    step(dt) {
      for (const s of list) s.pivot.rotation.z = -s.side * (rest + s.spring.step(dt));
    },
  };
}

export function tamborcito({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const R = 0.82, H = 0.5;
  tilt.add(lathe(smooth([[R - 0.02, -H], [R + 0.015, -H * 0.4], [R + 0.015, H * 0.4], [R - 0.02, H]], 24), M.red, { zone: 'aro' }));
  tilt.add(lathe([[0, -H], [R - 0.02, -H]], M.brown, { seg: 48 }));
  // aros dorados, parche y cuerda blanca en zigzag
  for (const s of [-1, 1]) {
    tilt.add(lathe([[R - 0.01, s * H - 0.05], [R + 0.06, s * H - 0.05], [R + 0.06, s * H + 0.05], [R - 0.01, s * H + 0.05], [R - 0.01, s * H - 0.05]], M.gold, { zone: 'aro', seg: 96 }));
  }
  const skin = keepY(head(R - 0.005, M.skin, 'parche', H + 0.052));
  tilt.add(skin);
  tilt.add(lacing(R + 0.07, H - 0.04, R + 0.07, -H + 0.04, 9, 0.016, M.rope));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const a = ((i + (s > 0 ? 0 : 0.5)) / 9) * Math.PI * 2;
    const b = mesh(new THREE.SphereGeometry(0.035, 12, 10), M.gold, 'aro');
    b.position.set(Math.cos(a) * (R + 0.075), s * (H - 0.04), Math.sin(a) * (R + 0.075));
    tilt.add(b);
  }
  const st = sticks(tilt, M.woodLight, M.woodLight, { length: 1.35, y: H + 0.1, reach: 0.22 });
  tilt.rotation.x = 0.5;
  const pulse = headPulse(skin), body = new Spring(320, 14);

  return {
    id: 'tamborcito', name: 'Tamborcito', short: 'Tambor', hint: 'Golpea al aire con el celular o toca el parche',
    hintTouch: 'Toca el parche o el aro dorado', shakeMode: 'golpe',
    group, sounds: ['tambor', 'aro'], defaultZone: 'parche', elevation: 14,
    shake(ev) { this.hit('parche', { strength: ev.intensity }); return 'parche'; },
    hit(zone, info) {
      if (zone === 'aro') {
        audio.play('aro', { gain: 0.85 });
        body.kick(-1.5);
      } else {
        // más agudo hacia el borde, como un tambor de verdad
        const edge = info.point ? Math.min(1, skin.worldToLocal(info.point.clone()).length() / R) : 0.2;
        audio.play('tambor', { gain: 0.75 + 0.25 * info.strength, rate: 1.1 + edge * 0.12 });
        pulse.kick(1); body.kick(-3.5);
      }
      st.strike();
      if (info.point) stage.ripple(info.point, '#fff2cc', zone === 'aro' ? 0.3 : 0.5);
      buzz(12);
    },
    update(dt, t) {
      pulse.step(dt); st.step(dt);
      const x = body.step(dt);
      tilt.position.y = x * 0.03;
      tilt.rotation.y = Math.sin(t * 0.5) * 0.06;
    },
  };
}

export function caja({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const Rt = 0.8, Rb = 0.56, H = 0.62;
  tilt.add(lathe(smooth([[Rb, -H], [Rb + 0.07, -H * 0.3], [Rt - 0.03, H * 0.55], [Rt - 0.01, H]], 28), M.woodHoney, { zone: 'casco' }));
  tilt.add(lathe([[0, -H], [Rb, -H]], M.woodDark, { seg: 48 }));
  // aro metálico que tensa el cuero y aro de abajo donde amarra la cuerda
  tilt.add(ring(Rt + 0.015, 0.038, M.iron, 'borde', H + 0.01));
  tilt.add(ring(Rt * 0.8 + Rb * 0.2 + 0.055, 0.03, M.iron, 'casco', -H * 0.35));
  tilt.add(lacing(Rt + 0.045, H - 0.02, Rt * 0.8 + Rb * 0.2 + 0.075, -H * 0.33, 7, 0.014, M.rope));
  for (let i = 0; i < 7; i++) { // cuñas de madera que afinan
    const a = ((i + 0.5) / 7) * Math.PI * 2, r = Rt * 0.8 + Rb * 0.2 + 0.08;
    const w = mesh(new THREE.BoxGeometry(0.09, 0.2, 0.06), M.woodDark, 'casco');
    w.position.set(Math.cos(a) * r, -H * 0.42, Math.sin(a) * r);
    w.rotation.y = -a + Math.PI / 2;
    tilt.add(w);
  }
  const skin = keepY(head(Rt - 0.01, M.skinDark, 'parche', H + 0.03));
  tilt.add(skin);
  tilt.rotation.x = 0.52;
  const pulse = headPulse(skin), body = new Spring(320, 14);

  return {
    id: 'caja', name: 'Caja vallenata', short: 'Caja', hint: 'Golpea al aire con el celular o toca el parche',
    hintTouch: 'Centro para el golpe abierto, borde para el repique', shakeMode: 'golpe',
    group, sounds: ['caja', 'caja_tapa', 'aro'], defaultZone: 'parche', elevation: 14,
    shake(ev) { this.hit('parche', { strength: ev.intensity }); return 'parche'; },
    hit(zone, info) {
      const edge = info.point ? Math.min(1, skin.worldToLocal(info.point.clone()).length() / Rt) : 0.2;
      if (zone === 'casco') {
        audio.play('aro', { gain: 0.7, rate: 0.85 });
      } else if (zone === 'borde' || edge > 0.72) {
        audio.play('caja_tapa', { gain: 1, rate: 1.05 });
        audio.play('aro', { gain: 0.35, rate: 1.1 });
      } else {
        audio.play('caja', { gain: 0.8 + 0.2 * info.strength, rate: 1.0 + edge * 0.08 });
      }
      pulse.kick(zone === 'casco' ? 0.2 : 1); body.kick(-3);
      if (info.point) stage.ripple(info.point, '#fff2cc', 0.45);
      buzz(12);
    },
    update(dt, t) {
      pulse.step(dt);
      const x = body.step(dt);
      tilt.position.y = x * 0.03;
      tilt.rotation.y = Math.sin(t * 0.5) * 0.06;
    },
  };
}

export function congas({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const build = (name, sound, r, h, wood, x, z) => {
    const g = new THREE.Group();
    const profile = smooth([[r * 0.62, 0], [r * 0.7, h * 0.12], [r * 1.02, h * 0.55], [r * 1.06, h * 0.72], [r * 0.96, h * 0.93], [r * 0.93, h]], 40);
    g.add(lathe(profile, wood, { zone: name + ':casco' }));
    g.add(lathe([[0, 0.001], [r * 0.62, 0.001]], M.black, { seg: 40 }));
    // herrajes cromados: aro, tensores y bandas
    g.add(ring(r * 0.97, 0.03, M.chrome, name + ':borde', h + 0.005));
    g.add(ring(r * 1.07, 0.014, M.chrome, name + ':casco', h * 0.68));
    g.add(ring(r * 0.74, 0.014, M.chrome, name + ':casco', h * 0.16));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const top = new THREE.Vector3(Math.cos(a) * r * 1.0, h - 0.01, Math.sin(a) * r * 1.0);
      const bot = new THREE.Vector3(Math.cos(a) * r * 1.09, h * 0.7, Math.sin(a) * r * 1.09);
      g.add(cylinderBetween(top, bot, 0.014, M.chrome, name + ':casco', 8));
      const lug = mesh(new THREE.BoxGeometry(0.05, 0.09, 0.05), M.chrome, name + ':casco');
      lug.position.copy(bot); lug.rotation.y = -a;
      g.add(lug);
    }
    const skin = keepY(head(r * 0.955, M.skin, name + ':parche', h + 0.02));
    g.add(skin);
    g.position.set(x, 0, z);
    group.add(g);
    return { g, skin, r, sound, pulse: headPulse(skin), body: new Spring(300, 13), x };
  };
  const drums = {
    conga: build('conga', 'conga', 0.5, 1.75, M.redWood, -0.52, 0.12),
    tumba: build('tumba', 'tumba', 0.57, 1.86, M.redWood, 0.56, -0.12),
  };
  group.rotation.x = 0.3;

  return {
    id: 'congas', name: 'Congas', hint: 'Golpea al aire con el celular o toca los parches',
    hintTouch: 'Centro para el tono abierto, borde para el toque seco', shakeMode: 'golpe',
    group, sounds: ['conga', 'conga_tapa', 'tumba', 'tumba_tapa'], defaultZone: 'conga:parche', elevation: 22,
    // ida y vuelta alternan los dos tambores
    strokeBothWays: true, // la ida suena la conga y la vuelta la tumba
    shake(ev) { const zone = ev.dir > 0 ? 'conga:parche' : 'tumba:parche'; this.hit(zone, { strength: ev.intensity }); return zone; },
    hit(zone, info) {
      const [which, part] = zone.split(':');
      const d = drums[which] || drums.conga;
      const edge = info.point ? Math.min(1, d.skin.worldToLocal(info.point.clone()).length() / d.r) : 0.2;
      const pan = d.x < 0 ? -0.2 : 0.2;
      if (part === 'casco') {
        audio.play(d.sound + '_tapa', { gain: 0.7, rate: 0.8, pan });
      } else if (part === 'borde' || edge > 0.74) {
        audio.play(d.sound + '_tapa', { gain: 1, pan });
      } else {
        audio.play(d.sound, { gain: 0.8 + 0.2 * info.strength, rate: 1 + edge * 0.05, pan });
      }
      d.pulse.kick(part === 'casco' ? 0.2 : 1); d.body.kick(-3);
      if (info.point) stage.ripple(info.point, '#fff2cc', 0.42);
      buzz(12);
    },
    update(dt) {
      for (const d of Object.values(drums)) {
        d.pulse.step(dt);
        d.g.position.y = d.body.step(dt) * 0.03;
      }
    },
  };
}

export function tambora({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const R = 0.98, H = 0.48;
  tilt.add(lathe(smooth([[R - 0.03, -H], [R + 0.02, -H * 0.4], [R + 0.02, H * 0.4], [R - 0.03, H]], 24), M.woodLight, { zone: 'casco' }));
  tilt.add(lathe([[0, -H], [R - 0.03, -H]], M.skinDark, { seg: 48 }));
  // aros gruesos de madera pintada, uno rojo y uno verde
  [[1, M.red], [-1, M.green]].forEach(([s, mat]) => {
    tilt.add(lathe([[R - 0.02, s * H - 0.07], [R + 0.09, s * H - 0.07], [R + 0.1, s * H], [R + 0.09, s * H + 0.07], [R - 0.02, s * H + 0.07], [R - 0.02, s * H - 0.07]], mat, { zone: 'aro', seg: 96 }));
  });
  tilt.add(lacing(R + 0.105, H - 0.02, R + 0.105, -H + 0.02, 8, 0.024, M.rope));
  const skin = keepY(head(R - 0.015, M.skin, 'parche', H + 0.072));
  tilt.add(skin);
  const st = sticks(tilt, M.woodDark, M.woodDark, { length: 1.5, y: H + 0.12, reach: 0.26 });
  tilt.rotation.x = 0.55;
  const pulse = headPulse(skin), body = new Spring(260, 12);

  return {
    id: 'tambora', name: 'Tambora', hint: 'Golpea al aire con el celular o toca el parche',
    hintTouch: 'Parche para el golpe grave, madera para el paloteo', shakeMode: 'golpe',
    group, sounds: ['tambora', 'tambora_grave', 'palo'], defaultZone: 'parche', elevation: 14,
    shake(ev) { this.hit('parche', { strength: ev.intensity }); return 'parche'; },
    hit(zone, info) {
      if (zone === 'parche') {
        const edge = info.point ? Math.min(1, skin.worldToLocal(info.point.clone()).length() / R) : 0.2;
        if (edge < 0.4) audio.play('tambora_grave', { gain: 0.9 });
        audio.play('tambora', { gain: 0.8 + 0.2 * info.strength, rate: 0.94 + edge * 0.1 });
        pulse.kick(1.3); body.kick(-4.5);
        buzz(18);
      } else {
        audio.play('palo', { gain: 0.9, rate: zone === 'aro' ? 1.0 : 0.82 });
        body.kick(-1.5);
        buzz(8);
      }
      st.strike();
      if (info.point) stage.ripple(info.point, '#fff2cc', zone === 'parche' ? 0.6 : 0.3);
    },
    update(dt, t) {
      pulse.step(dt); st.step(dt);
      const x = body.step(dt);
      tilt.position.y = x * 0.03;
      tilt.rotation.y = Math.sin(t * 0.5) * 0.06;
    },
  };
}
