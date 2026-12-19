// Instrumentos que se sacuden: maracas, pandereta, cascabeles.
import * as THREE from 'three';
import { Spring } from '../gestures.js';
import { bandsTexture } from '../materials.js';
import { lathe, smooth, mesh, ring, head, cylinderBetween } from '../parts.js';

export function maracas({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const paint = (base, accents) => new THREE.MeshPhysicalMaterial({
    map: bandsTexture(base, accents), roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.07,
  });
  const mats = [
    paint('#b0141c', ['#f0c558', '#f7ecd2', '#0f6a3e']),
    paint('#0f6a3e', ['#f0c558', '#f7ecd2', '#b0141c']),
  ];
  const bodyProfile = smooth([[0.075, 0], [0.16, 0.05], [0.37, 0.3], [0.45, 0.58], [0.4, 0.84], [0.24, 1.02], [0.0, 1.08]], 56);
  const handleProfile = smooth([[0.0, -0.03], [0.08, -0.01], [0.092, 0.06], [0.07, 0.2], [0.058, 0.62], [0.066, 0.9], [0.078, 1.0]], 40);

  const parts = [-1, 1].map((side, i) => {
    const pivot = new THREE.Group();
    const zone = side < 0 ? 'L' : 'R';
    const body = lathe(bodyProfile, mats[i], { zone });
    body.position.y = 0.98;
    const handle = lathe(handleProfile, M.woodHoney, { zone });
    const collar = ring(0.082, 0.02, M.gold, zone, 0.99);
    const cap = ring(0.06, 0.016, M.gold, zone, 0.03);
    pivot.add(handle, body, collar, cap);
    pivot.position.set(side * 0.34, 0, side < 0 ? 0.05 : -0.05);
    pivot.rotation.z = -side * 0.34;
    pivot.rotation.x = 0.1;
    group.add(pivot);
    return { pivot, spring: new Spring(260, 11), side, base: pivot.rotation.clone() };
  });

  let turn = 0;
  const strike = (p, strength) => {
    audio.play('maraca', { gain: 0.5 + 0.5 * strength, pan: p.side * 0.25, rate: p.side < 0 ? 1.0 : 1.06, humanize: 0.03 });
    p.spring.kick(7 + 9 * strength);
    buzz(8);
  };

  return {
    id: 'maracas', name: 'Maracas', hint: 'Sacude el celular o toca cada maraca', hintTouch: 'Toca cada maraca',
    group, sounds: ['maraca'], defaultZone: 'L', elevation: 8,
    hit(zone, info) {
      const p = zone === 'R' ? parts[1] : parts[0];
      strike(p, info.strength);
      if (info.point) stage.ripple(info.point, '#ffe9b0', 0.45);
    },
    shake(ev) {
      strike(parts[turn++ % 2], ev.intensity);
    },
    update(dt, t) {
      for (const p of parts) {
        const x = p.spring.step(dt);
        p.pivot.rotation.x = p.base.x + x * 0.12;
        p.pivot.rotation.z = p.base.z + Math.sin(t * 1.1 + p.side) * 0.015 - p.side * x * 0.03;
      }
    },
  };
}

export function pandereta({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const R = 1.0, wall = 0.08, H = 0.23;
  const rect = (y0, y1) => [[R, y0], [R + wall, y0], [R + wall, y1], [R, y1], [R, y0]];
  const wood = M.redWood.clone(); wood.side = THREE.DoubleSide;
  tilt.add(lathe(rect(H - 0.11, H), wood, { zone: 'aro', seg: 96 }));
  tilt.add(lathe(rect(-H, -H + 0.11), wood, { zone: 'aro', seg: 96 }));

  const N = 6, slot = 0.5, jingles = [];
  const disc = [[0.016, 0.02], [0.07, 0.022], [0.12, 0.004], [0.175, 0.0], [0.175, 0.007], [0.12, 0.013], [0.07, 0.032], [0.016, 0.03]];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.PI / N;
    const next = ((i + 1) / N) * Math.PI * 2 + Math.PI / N;
    // tramo de madera entre dos ranuras
    tilt.add(lathe(rect(-H + 0.11, H - 0.11), wood, { zone: 'aro', seg: 16, phiStart: a + slot / 2, phiLength: next - a - slot }));
    const rj = R + wall * 0.62;
    const pos = new THREE.Vector3(Math.sin(a) * rj, 0, Math.cos(a) * rj);
    const pin = cylinderBetween(pos.clone().setY(-H + 0.09), pos.clone().setY(H - 0.09), 0.012, M.steel, 'aro', 8);
    const pair = new THREE.Group();
    pair.position.copy(pos);
    const d1 = lathe(disc, M.brass, { seg: 40, zone: 'aro' }); d1.position.y = 0.03;
    const d2 = lathe(disc, M.brass, { seg: 40, zone: 'aro' }); d2.rotation.x = Math.PI; d2.position.y = -0.03;
    pair.add(d1, d2);
    tilt.add(pin, pair);
    jingles.push({ pair, d1, d2, spring: new Spring(520, 9), phase: i * 1.7 });
  }
  // parche tensado sobre el aro, con tachuelas doradas
  tilt.add(head(R + wall * 0.5, M.skin, 'parche', H + 0.004));
  tilt.add(lathe([[R + wall * 0.5, H + 0.004], [R + wall + 0.006, H - 0.004], [R + wall + 0.007, H - 0.085]], M.skin, { zone: 'aro', seg: 96 }));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const t = mesh(new THREE.SphereGeometry(0.02, 12, 10), M.gold, 'aro');
    t.position.set(Math.sin(a) * (R + wall + 0.008), H - 0.055, Math.cos(a) * (R + wall + 0.008));
    t.scale.z = 0.6; t.lookAt(0, H - 0.055, 0);
    tilt.add(t);
  }
  tilt.rotation.x = 0.78;
  tilt.rotation.z = 0.12;

  const body = new Spring(300, 13);
  const rattle = (amount) => jingles.forEach((j) => j.spring.kick((Math.random() - 0.5) * 60 * amount));

  return {
    id: 'pandereta', name: 'Pandereta', hint: 'Sacude el celular o golpea el parche', hintTouch: 'Golpea el parche o toca las sonajas',
    group, sounds: ['pandereta_golpe', 'pandereta_baja', 'pandereta_sube'], defaultZone: 'parche', elevation: 10,
    hit(zone, info) {
      if (zone === 'parche') {
        audio.play('pandereta_golpe', { gain: 0.7 + 0.3 * info.strength });
        body.kick(-5);
        if (info.point) stage.ripple(info.point, '#fff2cc', 0.5);
      } else {
        audio.play('pandereta_baja', { gain: 0.75 });
        body.kick(-2);
      }
      rattle(1);
      buzz(10);
    },
    shake(ev) {
      audio.play(ev.dir > 0 ? 'pandereta_baja' : 'pandereta_sube', { gain: 0.45 + 0.55 * ev.intensity, humanize: 0.03 });
      body.kick(ev.dir * 3.5);
      rattle(0.6 + ev.intensity);
    },
    update(dt, t) {
      const x = body.step(dt);
      tilt.position.z = x * 0.06;
      tilt.rotation.x = 0.78 + x * 0.03;
      tilt.rotation.y = Math.sin(t * 0.6) * 0.05;
      for (const j of jingles) {
        const v = j.spring.step(dt);
        j.d1.rotation.z = v * 0.02; j.d1.position.y = 0.03 + Math.abs(v) * 0.004;
        j.d2.rotation.z = -v * 0.017;
      }
    },
  };
}

export function cascabeles({ audio, stage, M, buzz }) {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);
  const handle = lathe(smooth([[0.0, -0.03], [0.1, 0.0], [0.115, 0.1], [0.085, 0.3], [0.075, 0.75], [0.09, 0.95], [0.085, 1.9], [0.07, 2.02], [0.0, 2.05]], 60), M.redWood, { zone: 'mango' });
  pivot.add(handle, ring(0.092, 0.022, M.gold, 'mango', 0.98), ring(0.08, 0.02, M.gold, 'mango', 0.04));
  // correa de cuero en la punta del mango
  const loop = mesh(new THREE.TorusGeometry(0.16, 0.018, 10, 40), M.leather, 'mango');
  loop.position.y = -0.14; pivot.add(loop);

  const bells = [];
  const bellGeo = new THREE.SphereGeometry(0.15, 32, 24);
  // ranura en cruz: dos arcos pegados a la esfera
  const arc = 1.5;
  const slitH = new THREE.TorusGeometry(0.146, 0.011, 6, 24, arc).rotateZ(Math.PI / 2 - arc / 2).rotateX(Math.PI / 2);
  const slitV = slitH.clone().rotateZ(Math.PI / 2);
  const rows = 4, per = 4;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < per; k++) {
      const a = (k / per) * Math.PI * 2 + r * (Math.PI / per);
      const y = 1.12 + r * 0.25;
      const arm = new THREE.Group();
      arm.position.set(Math.sin(a) * 0.085, y, Math.cos(a) * 0.085);
      arm.rotation.y = a;
      const bell = mesh(bellGeo, M.gold, 'campana');
      bell.position.z = 0.17;
      // ranura en cruz por donde sale el sonido
      const s1 = mesh(slitV, M.black); s1.position.z = 0.17;
      const s2 = mesh(slitH, M.black); s2.position.z = 0.17;
      const eye = mesh(new THREE.TorusGeometry(0.03, 0.01, 8, 16), M.brass, 'campana');
      eye.position.z = 0.03; eye.rotation.y = Math.PI / 2;
      arm.add(bell, s1, s2, eye);
      pivot.add(arm);
      bells.push({ arm, spring: new Spring(420, 7), base: a });
    }
  }
  pivot.rotation.z = -0.28;
  pivot.rotation.x = 0.12;

  const sway = new Spring(240, 10);
  const jingle = (strength, dir = 1) => {
    audio.play(strength > 0.75 ? 'cascabel' : (Math.random() > 0.4 ? 'cascabel' : 'cascabel_b'), { gain: 0.45 + 0.5 * strength, humanize: 0.03 });
    sway.kick(dir * (6 + 8 * strength));
    bells.forEach((b) => b.spring.kick((Math.random() - 0.5) * 40 * (0.5 + strength)));
    buzz(8);
  };
  let flip = 1;
  return {
    id: 'cascabeles', name: 'Cascabeles', hint: 'Sacude el celular o toca los cascabeles', hintTouch: 'Toca los cascabeles',
    group, sounds: ['cascabel', 'cascabel_b'], defaultZone: 'campana', elevation: 8,
    hit(zone, info) {
      flip = -flip;
      jingle(info.strength, flip);
      if (info.point) stage.ripple(info.point, '#ffe9b0', 0.4);
    },
    shake(ev) { jingle(ev.intensity, ev.dir); },
    update(dt, t) {
      const x = sway.step(dt);
      pivot.rotation.z = -0.28 + x * 0.1 + Math.sin(t * 0.9) * 0.012;
      for (const b of bells) {
        const v = b.spring.step(dt);
        b.arm.rotation.y = b.base + v * 0.03;
        b.arm.rotation.x = v * 0.025;
      }
    },
  };
}
