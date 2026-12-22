// Lógica pura de gestos, sin DOM, para poder probarla.

/**
 * Detecta sacudidas a partir de muestras del acelerómetro.
 * Dispara un golpe por cada cambio de dirección, como una maraca real:
 * las semillas chocan una vez al ir y otra al volver.
 */
/**
 * Golpe de tambor al aire. La mano arranca hacia un lado y frena en seco: el tambor debe
 * sonar en esa frenada, que es donde se siente el golpe, y nunca en el arranque. Para
 * distinguirlas se lleva una estimación de la velocidad del celular (la aceleración
 * acumulada, con olvido): frenar es acelerar fuerte en contra de la velocidad que se trae.
 * Arrancar es acelerar desde quieto o a favor del movimiento, y eso no suena por fuerte
 * que sea. Después de cada golpe la vara queda alta un momento, en proporción a lo seco
 * que fue: así la media vuelta de la mano arriba, que también es una frenada pero más
 * blanda, no suena. Un vaivén parejo frena igual en los dos extremos y suena en ambos.
 */
export class StrokeDetector {
  /**
   * Un tambor se golpea hacia un solo lado. La mano que regresa o se levanta para el golpe
   * siguiente también frena, hacia el lado contrario, y esa frenada no debe sonar.
   *
   * Cuando el golpe va hacia abajo, la gravedad dice cuál es cuál: frenar una bajada es el
   * golpe y frenar una subida es la mano que se levanta. La gravedad es la diferencia entre
   * la lectura con gravedad y la limpia, promediada cuando no cuadra, para que no importe si
   * una de las dos llega un cuadro tarde. El resultado es el mismo en iPhone y en Android, que
   * entregan los ejes al revés, porque cada uno voltea las dos lecturas a la vez.
   *
   * Cuando el golpe va de lado o hacia el frente no hay cómo saberlo: el lado lo fija el
   * primer golpe, y la frenada contraria solo cuenta si es bastante más fuerte que los
   * golpes que se vienen dando (`takeover`); entonces el lado cambia.
   *
   * Con `bothWays` suenan los dos extremos de un vaivén (las congas: ida y vuelta).
   */
  constructor({ threshold = 10, minSpeed = 0.22, memoryMs = 300, refractoryMs = 110, maxAccel = 42, maxSpeed = 1.6, bar = 0.6, barMs = 600, bothWays = false, takeover = 1.25, sideMs = 2500, refMs = 3000, plumb = 0.4 } = {}) {
    Object.assign(this, { threshold, minSpeed, memoryMs, refractoryMs, maxAccel, maxSpeed, bar, barMs, bothWays, takeover, sideMs, refMs, plumb });
    this.flip = 1;
    this.reset();
  }

  /** Olvida lo que traía: al cambiar de instrumento o al volver a la app. */
  reset() {
    this.peak = 0;          // lo más fuerte del último golpe
    this.ref = 0;           // qué tan fuerte se viene golpeando
    this.gravity = [0, 0, 0];
    this.primed = false;
    this.rest = null;       // la gravedad, promediada despacio
    this.v = [0, 0, 0];     // velocidad estimada, m/s
    this.armed = true;      // una sola vez por frenada
    this.brake = 0;         // velocidad que traía al empezar a frenar
    this.lastFire = -Infinity;
    this.lastDir = null;    // hacia dónde frenó el último golpe
    this.lastT = undefined;
    this.before = null;     // cómo estaba antes del último golpe, por si hay que olvidarlo
    this.deaf = false;
  }

  /**
   * Olvida el último golpe avisado: era el sacudón de un toque en la pantalla, y no debe
   * fijar el lado ni la fuerza de los golpes que siguen.
   */
  forget() {
    if (!this.before) return;
    Object.assign(this, this.before);
    this.before = null;
    this.deaf = true; // lo que queda de ese sacudón tampoco cuenta como fuerza
  }

  /**
   * Mismos datos que ShakeDetector.feed, más `total`: la lectura con gravedad del mismo
   * instante, cuando `a` viene sin ella. Devuelve null o { intensity, dir }.
   */
  feed(a, t, includesGravity = false, total = null) {
    let x = a.x || 0, y = a.y || 0, z = a.z || 0;
    const raw = includesGravity ? [x, y, z]
      : total && total.x !== null && total.x !== undefined ? [total.x || 0, total.y || 0, total.z || 0] : null;
    const gap = t - (this.lastT ?? t - 16.7);
    // el sensor estuvo parado (app en segundo plano): la velocidad que se traía ya no vale
    if (gap > 250 || gap < 0) { this.v = [0, 0, 0]; this.brake = 0; this.rest = null; }
    const dt = Math.min(200, Math.max(1, gap));
    this.lastT = t;
    if (includesGravity) {
      const k = Math.exp(-dt / 160);
      if (!this.primed) { this.gravity = [x, y, z]; this.primed = true; }
      this.gravity[0] = k * this.gravity[0] + (1 - k) * x;
      this.gravity[1] = k * this.gravity[1] + (1 - k) * y;
      this.gravity[2] = k * this.gravity[2] + (1 - k) * z;
      x -= this.gravity[0]; y -= this.gravity[1]; z -= this.gravity[2];
    }
    const mag = Math.hypot(x, y, z), v = this.v;
    // Parte vertical de la aceleración, de -1 a 1: positiva si empuja hacia arriba (frena una
    // bajada), negativa si empuja hacia abajo (frena una subida). null si no se sabe.
    let vert = null;
    if (raw) {
      let up;
      if (includesGravity) {
        // sin lectura limpia, la gravedad es el promedio lento de lo que marca el sensor
        const k = Math.exp(-dt / 1000), r = this.rest ?? (this.rest = raw.slice());
        for (let i = 0; i < 3; i++) r[i] = k * r[i] + (1 - k) * raw[i];
        const g = Math.hypot(r[0], r[1], r[2]);
        if (g > 6 && g < 13) up = ((raw[0] - r[0]) * r[0] + (raw[1] - r[1]) * r[1] + (raw[2] - r[2]) * r[2]) / g;
      } else {
        // Con lectura limpia, la gravedad es lo que le falta para llegar a la otra lectura.
        // Si esa diferencia mide lo que mide la gravedad, las dos lecturas son del mismo
        // instante y se le cree enseguida: así sigue el giro de la muñeca. Si no, una llegó
        // tarde, y se promedia despacio para que el desfase no la tuerza.
        const now = [raw[0] - x, raw[1] - y, raw[2] - z], r = this.rest ?? (this.rest = now.slice());
        const k = Math.exp(-dt / (Math.abs(Math.hypot(now[0], now[1], now[2]) - 9.81) < 1 ? 30 : 300));
        for (let i = 0; i < 3; i++) r[i] = k * r[i] + (1 - k) * now[i];
        const g = Math.hypot(r[0], r[1], r[2]);
        if (g > 6 && g < 13) up = (x * r[0] + y * r[1] + z * r[2]) / g;
      }
      if (up !== undefined && mag > 0) vert = Math.max(-1, Math.min(1, up / mag));
    }
    // velocidad que se trae en contra de esta aceleración, antes de sumarla
    const against = mag > 0 ? -(x * v[0] + y * v[1] + z * v[2]) / mag : 0;
    // la frenada se mide por la velocidad con que empezó: al cruzar el umbral ya se gastó una parte
    this.brake = against > 0 ? Math.max(this.brake, against) : 0;
    // La velocidad se olvida con el tiempo para que no se acumule el error del sensor, pero
    // casi no durante el gesto: si se olvidara parte del arranque, la frenada dejaría una
    // velocidad de sobra en contra, y un golpe suave justo después no se vería.
    const keep = Math.exp(-dt / (mag < this.threshold * 0.5 ? this.memoryMs : this.memoryMs * 5)), h = dt / 1000;
    v[0] = (v[0] + x * h) * keep; v[1] = (v[1] + y * h) * keep; v[2] = (v[2] + z * h) * keep;
    // una mano no pasa de unos metros por segundo: más que eso es error acumulado del sensor
    const sp = Math.hypot(v[0], v[1], v[2]);
    if (sp > 4) { v[0] *= 4 / sp; v[1] *= 4 / sp; v[2] *= 4 / sp; }

    if (mag < this.threshold * 0.5) { this.armed = true; this.deaf = false; return null; }
    if (!this.armed) { // sigue el mismo golpe
      if (!this.deaf) { this.peak = Math.max(this.peak, mag); this.ref = Math.max(this.ref, mag); }
      return null;
    }
    const age = t - this.lastFire, dir = [x / mag, y / mag, z / mag], d = this.lastDir;
    let opposite = !!d && age < this.sideMs && dir[0] * d[0] + dir[1] * d[1] + dir[2] * d[2] < 0;
    let need = this.threshold;
    if (!this.bothWays && vert !== null && Math.abs(vert) >= this.plumb) {
      // el golpe va hacia abajo: la gravedad decide
      if (vert < 0) return null; // frena una subida: es la mano que se levanta o regresa
      opposite = false;          // frena una bajada: es el golpe, venga de donde venga el anterior
    } else if (opposite) {
      // Hacia el mismo lado que el último golpe es otro golpe, por suave que sea. Hacia el
      // lado contrario es la vuelta de la mano, salvo que venga con fuerza.
      need = Math.max(need, this.bothWays
        ? this.bar * this.peak * Math.exp(-age / this.barMs)
        : this.takeover * this.ref * Math.exp(-age / this.refMs));
    }
    if (mag < need || this.brake < this.minSpeed) return null;
    if (age < this.refractoryMs) return null;
    this.before = { peak: this.peak, ref: this.ref, lastFire: this.lastFire, lastDir: this.lastDir, flip: this.flip };
    this.armed = false;
    this.lastFire = t;
    this.peak = mag;
    this.ref = Math.max(mag, this.ref * Math.exp(-age / this.refMs));
    if (opposite) this.flip = -this.flip;
    this.lastDir = dir;
    // la fuerza del golpe es sobre todo la velocidad que se frena
    const n = Math.max((this.brake - this.minSpeed) / (this.maxSpeed - this.minSpeed), (mag - this.threshold) / (this.maxAccel - this.threshold));
    return { intensity: 0.35 + 0.65 * Math.min(1, Math.max(0, n)), dir: this.flip };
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
