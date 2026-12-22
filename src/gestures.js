// Lógica pura de gestos, sin DOM, para poder probarla.

/**
 * Detecta sacudidas a partir de muestras del acelerómetro.
 * Dispara un golpe por cada cambio de dirección, como una maraca real:
 * las semillas chocan una vez al ir y otra al volver.
 */
/**
 * Golpe de tambor al aire. Un golpe tiene dos empujones: el arranque del movimiento hacia
 * un lado y la frenada seca hacia el otro. El tambor debe sonar en la frenada, que es donde
 * la mano siente el golpe, así que solo cuenta un empujón fuerte que viene justo después
 * de otro en sentido contrario. El arranque nunca suena, por fuerte que sea.
 */
export class StrokeDetector {
  constructor({ threshold = 12, track = 3.5, refractoryMs = 150, windowMs = 400, maxAccel = 42 } = {}) {
    Object.assign(this, { threshold, track, refractoryMs, windowMs, maxAccel });
    this.gravity = [0, 0, 0];
    this.cur = null;  // empujón en curso: { dir, t, peak, fired }
    this.prev = null; // el anterior, en sentido contrario
    this.lastFire = -Infinity;
    this.lastDir = null;
    this.flip = 1;
  }

  /** Mismos datos que ShakeDetector.feed. Devuelve null o { intensity, dir }. */
  feed(a, t, includesGravity = false) {
    let x = a.x || 0, y = a.y || 0, z = a.z || 0;
    if (includesGravity) {
      const dt = Math.min(200, Math.max(1, t - (this.lastT ?? t - 16.7)));
      this.lastT = t;
      const k = Math.exp(-dt / 160);
      if (!this.primed) { this.gravity = [x, y, z]; this.primed = true; }
      this.gravity[0] = k * this.gravity[0] + (1 - k) * x;
      this.gravity[1] = k * this.gravity[1] + (1 - k) * y;
      this.gravity[2] = k * this.gravity[2] + (1 - k) * z;
      x -= this.gravity[0]; y -= this.gravity[1]; z -= this.gravity[2];
    }
    const mag = Math.hypot(x, y, z);
    if (mag < this.track) {
      // quieto un rato: lo que venga después es un movimiento nuevo
      if (this.cur && t - this.cur.t > this.windowMs) { this.cur = null; this.prev = null; }
      return null;
    }
    const dir = [x / mag, y / mag, z / mag];
    const c = this.cur;
    if (!c) this.cur = { dir, t, peak: mag, fired: false };
    else if (dir[0] * c.dir[0] + dir[1] * c.dir[1] + dir[2] * c.dir[2] < 0) {
      this.prev = c;
      this.cur = { dir, t, peak: mag, fired: false };
    } else { c.t = t; c.peak = Math.max(c.peak, mag); }

    const now = this.cur;
    if (mag < this.threshold || now.fired) return null;
    if (!this.prev || t - this.prev.t > this.windowMs) return null; // es el arranque, no la frenada
    if (t - this.lastFire < this.refractoryMs) return null;
    now.fired = true;
    this.lastFire = t;
    const d = this.lastDir;
    if (d && dir[0] * d[0] + dir[1] * d[1] + dir[2] * d[2] < 0) this.flip = -this.flip;
    this.lastDir = dir;
    // suena al cruzar el umbral, sin esperar el pico; la fuerza se estima también por el arranque
    const force = Math.max(mag, this.prev.peak * 1.6);
    const intensity = Math.min(1, Math.max(0, (force - this.threshold) / (this.maxAccel - this.threshold)));
    return { intensity: 0.35 + 0.65 * intensity, dir: this.flip };
  }
}

export class ShakeDetector {
  constructor({ threshold = 7, refractoryMs = 55, maxAccel = 32 } = {}) {
    this.threshold = threshold;
    this.refractoryMs = refractoryMs;
    this.maxAccel = maxAccel;
    this.gravity = [0, 0, 0];
    this.lastDir = [0, 0, 0];
    this.lastFire = -Infinity;
    this.armed = true;
    this.flip = 1;
  }

  /**
   * @param {{x:number,y:number,z:number}} a aceleración en m/s²
   * @param {number} t tiempo en ms
   * @param {boolean} includesGravity si la muestra trae la gravedad sumada
   * @returns {null | {intensity:number, dir:1|-1}}
   */
  feed(a, t, includesGravity = false) {
    let x = a.x || 0, y = a.y || 0, z = a.z || 0;
    if (includesGravity) {
      // filtro paso bajo para estimar la gravedad y restarla; por tiempo y no por muestra,
      // porque cada celular entrega el sensor a un ritmo distinto
      const dt = Math.min(200, Math.max(1, t - (this.lastT ?? t - 16.7)));
      this.lastT = t;
      const k = Math.exp(-dt / 160);
      if (!this.primed) { this.gravity = [x, y, z]; this.primed = true; } // sin esto, el primer dato suena solo
      this.gravity[0] = k * this.gravity[0] + (1 - k) * x;
      this.gravity[1] = k * this.gravity[1] + (1 - k) * y;
      this.gravity[2] = k * this.gravity[2] + (1 - k) * z;
      x -= this.gravity[0]; y -= this.gravity[1]; z -= this.gravity[2];
    }
    const mag = Math.hypot(x, y, z);
    if (mag < this.threshold * 0.6) this.armed = true;
    if (mag < this.threshold) return null;
    if (t - this.lastFire < this.refractoryMs) return null;

    const dot = x * this.lastDir[0] + y * this.lastDir[1] + z * this.lastDir[2];
    const reversed = dot < 0;
    if (!this.armed && !reversed) return null;

    this.armed = false;
    this.lastFire = t;
    this.lastDir = [x / mag, y / mag, z / mag];
    if (reversed) this.flip = -this.flip;
    const intensity = Math.min(1, (mag - this.threshold) / (this.maxAccel - this.threshold));
    return { intensity: 0.35 + 0.65 * intensity, dir: this.flip };
  }
}

/**
 * Sigue un dedo que raspa a lo largo de un eje (guacharaca).
 * Entrega velocidad suavizada, cambios de dirección y surcos cruzados.
 */
export class ScrapeTracker {
  constructor({ ridge = 12, maxSpeed = 2200 } = {}) {
    this.ridge = ridge;       // px entre surcos
    this.maxSpeed = maxSpeed; // px/s que cuenta como raspado a fondo
    this.reset();
  }

  reset() {
    this.pos = null;
    this.t = 0;
    this.speed = 0;
    this.dir = 0;
    this.acc = 0;
  }

  /**
   * @param {number} pos posición a lo largo del eje, en px
   * @param {number} t tiempo en ms
   * @returns {{speed:number, level:number, dir:number, reversed:boolean, ridges:number}}
   */
  move(pos, t) {
    if (this.pos === null) {
      this.pos = pos; this.t = t;
      return { speed: 0, level: 0, dir: 0, reversed: false, ridges: 0 };
    }
    const d = pos - this.pos;
    const dt = Math.max(1, t - this.t);
    this.pos = pos; this.t = t;
    const inst = Math.abs(d) / dt * 1000;
    this.speed = this.speed * 0.6 + inst * 0.4;

    const dir = Math.abs(d) < 0.5 ? this.dir : Math.sign(d);
    const reversed = this.dir !== 0 && dir !== 0 && dir !== this.dir;
    const started = this.dir === 0 && dir !== 0;
    if (reversed) this.acc = 0;
    this.dir = dir;

    this.acc += Math.abs(d);
    const ridges = Math.floor(this.acc / this.ridge);
    this.acc -= ridges * this.ridge;

    return {
      speed: this.speed,
      level: Math.min(1, this.speed / this.maxSpeed),
      dir,
      reversed: reversed || started,
      ridges,
    };
  }

  /** El dedo se quedó quieto: la velocidad cae. */
  idle(t) {
    if (t - this.t > 60) this.speed *= 0.5;
    return Math.min(1, this.speed / this.maxSpeed);
  }
}

/** Resorte amortiguado para animar golpes. */
export class Spring {
  constructor(stiffness = 220, damping = 14) {
    this.k = stiffness; this.c = damping;
    this.x = 0; this.v = 0; this.target = 0;
  }
  kick(v) { this.v += v; }
  step(dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = -this.k * (this.x - this.target) - this.c * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Semitonos -> factor de velocidad de reproducción. */
export const semis = (n) => Math.pow(2, n / 12);

/**
 * Qué hueco de la flauta queda bajo el dedo.
 * `centers` son las posiciones de los huecos a lo largo de la flauta, en orden.
 * Un toque lejos de los extremos no cuenta. Con `prev`, el dedo que ya está en un hueco
 * no salta al vecino por un temblor en el borde, y si se sale por la punta conserva el suyo.
 */
export function pickHole(s, centers, prev = -1, slack = 0.18) {
  const n = centers.length;
  if (!n) return -1;
  const pitch = n > 1 ? Math.abs(centers[n - 1] - centers[0]) / (n - 1) : 1;
  let best = 0;
  for (let i = 1; i < n; i++) if (Math.abs(s - centers[i]) < Math.abs(s - centers[best])) best = i;
  if (Math.abs(s - centers[best]) > pitch * 0.85) return prev;
  if (prev >= 0 && prev < n && best !== prev) {
    if (Math.abs(s - centers[prev]) - Math.abs(s - centers[best]) < slack * pitch) return prev;
  }
  return best;
}

/**
 * Flauta de una sola voz. Suena el último hueco que se tapó; al soltarlo vuelve al anterior
 * que siga tapado. Así sirve tocar con un dedo por nota y también ligar dos notas.
 */
export class Fingering {
  constructor() { this.order = []; } // del más viejo al más nuevo
  get hole() { return this.order.length ? this.order[this.order.length - 1].hole : -1; }
  holeOf(id) { return this.order.find((f) => f.id === id)?.hole ?? -1; }
  down(id, hole) {
    this.order = this.order.filter((f) => f.id !== id);
    this.order.push({ id, hole });
    return this.hole;
  }
  move(id, hole) {
    const f = this.order.find((x) => x.id === id);
    if (!f || f.hole === hole) return this.hole;
    return this.down(id, hole);
  }
  up(id) {
    this.order = this.order.filter((f) => f.id !== id);
    return this.hole;
  }
  clear() { this.order = []; }
}
