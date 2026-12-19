// Piezas reutilizables para armar instrumentos.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function mesh(geo, mat, zone) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (zone) m.userData.zone = zone;
  return m;
}

/** Sólido de revolución a partir de un perfil [radio, altura]. */
export function lathe(profile, mat, { seg = 72, zone, phiStart = 0, phiLength = Math.PI * 2 } = {}) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  return mesh(new THREE.LatheGeometry(pts, seg, phiStart, phiLength), mat, zone);
}

/** Perfil suave que pasa por los puntos dados (spline). */
export function smooth(points, n = 40) {
  const c = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return c.getPoints(n).map((p) => [p.x, p.y]);
}

export function cylinderBetween(a, b, radius, mat, zone, radial = 10) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = mesh(new THREE.CylinderGeometry(radius, radius, len, radial), mat, zone);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

export function ring(radius, tube, mat, zone, y = 0) {
  const m = mesh(new THREE.TorusGeometry(radius, tube, 20, 96), mat, zone);
  m.rotation.x = Math.PI / 2;
  m.position.y = y;
  return m;
}

/** Parche: disco hacia +Y, con el mapa de cuero centrado. */
export function head(radius, mat, zone, y = 0) {
  const m = mesh(new THREE.CircleGeometry(radius, 96), mat, zone);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.castShadow = false;
  return m;
}

/** Cuerda tensora en zigzag entre dos aros. */
export function lacing(rTop, yTop, rBot, yBot, n, radius, mat) {
  const g = new THREE.Group();
  const p = (r, y, a) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 0.5) / n) * Math.PI * 2;
    const a2 = ((i + 1) / n) * Math.PI * 2;
    g.add(cylinderBetween(p(rTop, yTop, a0), p(rBot, yBot, a1), radius, mat, undefined, 6));
    g.add(cylinderBetween(p(rBot, yBot, a1), p(rTop, yTop, a2), radius, mat, undefined, 6));
  }
  return g;
}

/** Baqueta: palo torneado con cabeza redonda. La punta queda en el origen. */
export function stick(length, mat, tipMat = mat, r = 0.035) {
  const g = new THREE.Group();
  const body = lathe(smooth([[r * 0.55, 0.06], [r * 0.7, length * 0.3], [r, length * 0.75], [r * 0.9, length]], 16), mat, { seg: 16 });
  const tip = mesh(new THREE.SphereGeometry(r * 1.5, 20, 16), tipMat);
  tip.scale.y = 1.3;
  tip.position.y = 0.04;
  g.add(body, tip);
  return g;
}

/** Busca hacia arriba el nombre de zona del objeto tocado. */
export function zoneOf(obj) {
  for (let o = obj; o; o = o.parent) if (o.userData && o.userData.zone) return o.userData.zone;
  return null;
}
