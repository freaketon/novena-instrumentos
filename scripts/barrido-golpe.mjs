// Barrido: levantar la mano (lift) antes de cada golpe (windup), a varios ritmos, con y sin pausa,
// golpeando hacia abajo (con la gravedad a la vista, en tres formas de entregarla) o de lado.
// Uso: node scripts/barrido-golpe.mjs [ruta a gestures.js] ['{"opciones":"del detector"}']
import { pathToFileURL } from 'node:url';
const { StrokeDetector } = await import(pathToFileURL(process.argv[2] || new URL('../src/gestures.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).href);
const opts = JSON.parse(process.argv[3] || '{}');
const half = (u, ms, amp) => (u >= 0 && u < ms ? amp * Math.sin(Math.PI * u / ms) : 0);
const G = 9.81;
const MODES = {
  'abajo, Android':        (x) => [{ x, y: 0, z: 0 }, false, { x: x + G, y: 0, z: 0 }],
  'abajo, iPhone':         (x) => [{ x: -x, y: 0, z: 0 }, false, { x: -(x + G), y: 0, z: 0 }],
  'abajo, sin limpia':     (x) => [{ x: x + G, y: 0, z: 0 }, true, null],
  'de lado':               (x) => [{ x, y: 0, z: 0 }, false, { x, y: G, z: 0 }],
  'de lado, sin limpia':   (x) => [{ x, y: G, z: 0 }, true, null],
  'sin dato de gravedad':  (x) => [{ x, y: 0, z: 0 }, false, null],
  // Android puede leer las dos lecturas de sensores distintos: una llega un cuadro tarde
  'abajo, total atrasada': (x, prev) => [{ x, y: 0, z: 0 }, false, { x: prev + G, y: 0, z: 0 }],
  'abajo, limpia atrasada': (x, prev) => [{ x: prev, y: 0, z: 0 }, false, { x: x + G, y: 0, z: 0 }],
  'abajo iPhone, total atrasada': (x, prev) => [{ x: -x, y: 0, z: 0 }, false, { x: -(prev + G), y: 0, z: 0 }],
};
function run(mode, list, { lift, liftMs = 120, hold = 60, hz = 60, secs }) {
  const d = new StrokeDetector(opts); const ev = []; let prev = 0;
  for (let i = 0; i < secs * hz; i++) { const t = i / hz * 1000; let x = 0;
    for (const [t0, w] of list) { const u = t - t0; x += -half(u, 110, w) + half(u - 110, 45, w * 110 / 45);
      x += half(u + hold + 2 * liftMs, liftMs, lift) - half(u + hold + liftMs, liftMs, lift); }
    const [a, g, total] = MODES[mode](x, prev); prev = x; if (d.feed(a, t, g, total)) ev.push(t); }
  let onStop = 0, onLift = 0, other = 0;
  for (const t of ev) { if (list.some(([t0]) => t >= t0 + 110 && t <= t0 + 110 + 45 + 34)) onStop++; else if (list.some(([t0]) => t < t0 && t > t0 - 400)) onLift++; else other++; }
  return { n: list.length, onStop, onLift, other };
}
for (const mode of Object.keys(MODES)) {
  let cases = 0, perfect = 0, latched = 0, extra = 0, missed = 0; const worst = [];
  for (const pause of [false, true]) for (const gap of [600, 800, 1000]) for (const windup of [5, 6, 8, 12, 18]) for (const lift of [0, 8, 10, 12, 14, 16, 20]) {
    let list = Array.from({ length: 6 }, (_, k) => [500 + k * gap, windup]);
    if (pause) list = list.map(([t, w], k) => [k >= 3 ? t + 3000 : t, w]);
    const r = run(mode, list, { lift, secs: (list.at(-1)[0] + 600) / 1000 }); cases++;
    if (r.onStop === r.n && !r.onLift && !r.other) perfect++;
    else { if (r.onStop <= r.n / 2 && r.onLift >= r.n / 2) latched++; else if (r.onStop < r.n) missed++; else extra++;
      if (worst.length < 4) worst.push(`w${windup} l${lift} ${gap}ms${pause ? ' pausa' : ''}: ${r.onStop}/${r.n} golpes, ${r.onLift} levantones, ${r.other} otros`); }
  }
  console.log(`${mode.padEnd(29)} casos ${cases}  exactos ${perfect}  enganchados al levantón ${latched}  faltan golpes ${missed}  sobra algún sonido ${extra}`);
  for (const w of worst) console.log('    ' + w);
}
