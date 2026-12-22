import { describe, it, expect } from 'vitest';
import { ShakeDetector, StrokeDetector, ScrapeTracker, Spring, semis, pickHole, Fingering } from '../src/gestures.js';
import { GROUPS, SINGLES, ALL_FILES, filesOf, softClipCurve, TRIM } from '../src/audio.js';
import { SOUNDS } from '../scripts/sounds.mjs';
import { existsSync } from 'node:fs';

/** Sacudida senoidal a `hz` con amplitud `amp` m/s², muestreada a 60 Hz. */
function shake(detector, { hz, amp, seconds, gravity = false }) {
  const events = [];
  for (let i = 0; i < seconds * 60; i++) {
    const t = (i / 60) * 1000;
    const x = amp * Math.sin(2 * Math.PI * hz * (t / 1000));
    const ev = detector.feed({ x, y: gravity ? 9.81 : 0, z: 0 }, t, gravity);
    if (ev) events.push({ ...ev, t });
  }
  return events;
}

describe('ShakeDetector', () => {
  it('da un golpe por cada ida y cada vuelta', () => {
    const ev = shake(new ShakeDetector(), { hz: 3, amp: 20, seconds: 2 });
    expect(ev.length).toBeGreaterThanOrEqual(11); // 3 Hz x 2 s = 12 cambios de dirección
    expect(ev.length).toBeLessThanOrEqual(13);
  });

  it('alterna la dirección entre golpes seguidos', () => {
    const ev = shake(new ShakeDetector(), { hz: 3, amp: 20, seconds: 1 });
    for (let i = 1; i < ev.length; i++) expect(ev[i].dir).toBe(-ev[i - 1].dir);
  });

  it('no suena con el celular quieto ni con movimientos suaves', () => {
    expect(shake(new ShakeDetector(), { hz: 1, amp: 2, seconds: 3 })).toHaveLength(0);
    expect(shake(new ShakeDetector(), { hz: 0, amp: 0, seconds: 3, gravity: true })).toHaveLength(0);
  });

  it('funciona cuando el sensor incluye la gravedad', () => {
    const ev = shake(new ShakeDetector(), { hz: 3, amp: 22, seconds: 2, gravity: true });
    expect(ev.length).toBeGreaterThanOrEqual(9);
    expect(ev.length).toBeLessThanOrEqual(14);
  });

  it('sacudir más fuerte suena más fuerte', () => {
    const soft = shake(new ShakeDetector(), { hz: 3, amp: 11, seconds: 1 });
    const hard = shake(new ShakeDetector(), { hz: 3, amp: 30, seconds: 1 });
    const avg = (l) => l.reduce((a, e) => a + e.intensity, 0) / l.length;
    expect(avg(hard)).toBeGreaterThan(avg(soft));
    for (const e of [...soft, ...hard]) {
      expect(e.intensity).toBeGreaterThan(0);
      expect(e.intensity).toBeLessThanOrEqual(1);
    }
  });

  it('no repite golpes dentro del mismo impulso', () => {
    const d = new ShakeDetector();
    let n = 0;
    for (let t = 0; t < 400; t += 16) if (d.feed({ x: 25, y: 0, z: 0 }, t)) n++;
    expect(n).toBe(1);
  });
});

/**
 * Golpes al aire, con física coherente: cada golpe arranca con `windup` m/s² durante
 * `startMs`, y frena en `stopMs` exactamente la velocidad que ganó. `back` es la fuerza del
 * regreso de la mano (0 = se queda abajo): arranca hacia atrás y frena arriba.
 */
// Cómo llega el golpe al detector. El golpe va por x: negativo arranca, positivo frena.
// `down` lo pone hacia abajo, con la gravedad a la vista en las tres formas en que un
// celular la entrega: lectura limpia más lectura con gravedad (Android), lo mismo con los
// ejes al revés (iPhone) y solo la lectura con gravedad.
const G = 9.81;
const WAYS = {
  android: (x) => ({ a: { x, y: 0, z: 0 }, g: false, total: { x: x + G, y: 0, z: 0 } }),
  iphone: (x) => ({ a: { x: -x, y: 0, z: 0 }, g: false, total: { x: -(x + G), y: 0, z: 0 } }),
  soloConGravedad: (x) => ({ a: { x: x + G, y: 0, z: 0 }, g: true, total: null }),
};
function strokes(detector, list, { seconds = 2.4, startMs = 110, stopMs = 45, back = 0, backMs = 150, lift = 0, liftMs = 120, hold = 60, gravity = false, hz = 60, down = null } = {}) {
  const half = (u, ms, amp) => (u >= 0 && u < ms ? amp * Math.sin(Math.PI * u / ms) : 0);
  const events = [];
  for (let i = 0; i < seconds * hz; i++) {
    const t = (i / hz) * 1000;
    let x = 0;
    for (const [t0, windup] of list) {
      const u = t - t0, stop = windup * startMs / stopMs;
      x += -half(u, startMs, windup) + half(u - startMs, stopMs, stop);
      if (back) x += half(u - startMs - stopMs - 20, backMs, back) - half(u - startMs - stopMs - 20 - backMs, backMs, back);
      // levantar la mano antes del golpe: sube, frena arriba y espera un momento
      if (lift) x += half(u + hold + 2 * liftMs, liftMs, lift) - half(u + hold + liftMs, liftMs, lift);
    }
    const w = down && WAYS[down](x);
    const ev = down ? detector.feed(w.a, t, w.g, w.total) : detector.feed({ x, y: gravity ? 9.81 : 0, z: 0 }, t, gravity);
    if (ev) events.push({ ...ev, t });
  }
  return events;
}
/** Cada sonido debe caer en la frenada de su golpe: después del arranque y antes de que acabe la frenada. */
function expectOnTheStops(ev, list, { startMs = 110, stopMs = 45, slack = 17 } = {}) {
  expect(ev.length).toBe(list.length);
  ev.forEach((e, i) => {
    expect(e.t).toBeGreaterThanOrEqual(list[i][0] + startMs);
    expect(e.t).toBeLessThanOrEqual(list[i][0] + startMs + stopMs + slack);
  });
}
const every = (n, gap, windup, t0 = 100) => Array.from({ length: n }, (_, k) => [t0 + k * gap, windup]);

describe('golpe de tambor al aire', () => {
  it('un golpe suave suena una vez, en la frenada', () => {
    expectOnTheStops(strokes(new StrokeDetector(), [[200, 6]]), [[200, 6]]);
  });

  it('un golpe fuerte suena en la frenada, no en el arranque', () => {
    for (const startMs of [110, 180]) {
      expectOnTheStops(strokes(new StrokeDetector(), [[200, 18]], { startMs }), [[200, 18]], { startMs });
    }
    // el detector de las maracas sonaría ya en el arranque: por eso los tambores usan otro
    expect(strokes(new ShakeDetector(), [[200, 18]])[0].t).toBeLessThan(310);
  });

  it('varios golpes fuertes seguidos: cada uno suena en su frenada', () => {
    const list = every(4, 400, 18);
    expectOnTheStops(strokes(new StrokeDetector(), list), list);
    // con el regreso completo de la mano entre golpe y golpe: la media vuelta arriba no suena
    // (regresar 10 cm en 200 ms pide unos 15 m/s² al arrancar y al frenar)
    for (const windup of [12, 18]) {
      const fast = every(4, 400, windup);
      expectOnTheStops(strokes(new StrokeDetector(), fast, { back: windup * 0.85, backMs: 100 }), fast);
    }
  });

  it('golpes con regreso suave de la mano: uno por golpe', () => {
    for (const windup of [7, 12, 18]) {
      const list = every(4, 520, windup);
      expectOnTheStops(strokes(new StrokeDetector(), list, { back: 4 }), list);
      expectOnTheStops(strokes(new StrokeDetector(), list, { back: 4, gravity: true }), list);
    }
  });

  it('funciona con sensores lentos y rápidos', () => {
    const list = every(4, 450, 12);
    for (const hz of [30, 60, 120]) expectOnTheStops(strokes(new StrokeDetector(), list, { hz, back: 3 }), list, { slack: 1000 / hz + 1 });
  });

  it('golpeando hacia abajo, levantar la mano nunca suena, por fuerte que se levante', () => {
    for (const down of ['android', 'iphone', 'soloConGravedad']) for (const windup of [6, 12, 18]) for (const lift of [12, 16, 20]) for (const gap of [600, 1000]) {
      const list = every(5, gap, windup, 400);
      expectOnTheStops(strokes(new StrokeDetector(), list, { lift, down, seconds: 5.2 }), list);
      // tras una pausa larga tampoco se engancha al levantón
      const paused = list.map(([t0, w], k) => [k >= 3 ? t0 + 3000 : t0, w]);
      expectOnTheStops(strokes(new StrokeDetector(), paused, { lift, down, seconds: 8.4 }), paused);
    }
    // levantar el celular y nada más: no suena
    for (const down of ['android', 'iphone', 'soloConGravedad']) {
      const d = new StrokeDetector(), ev = [];
      for (let i = 0; i < 90; i++) {
        const u = i * 16.7 - 300, x = (u >= 0 && u < 120 ? 20 * Math.sin(Math.PI * u / 120) : 0) - (u >= 120 && u < 240 ? 20 * Math.sin(Math.PI * (u - 120) / 120) : 0);
        const w = WAYS[down](x), e = d.feed(w.a, i * 16.7, w.g, w.total);
        if (e) ev.push(e);
      }
      expect(ev.length).toBe(0);
    }
  });

  it('golpeando hacia abajo con las dos lecturas del sensor desfasadas un cuadro', () => {
    // Android puede leer la lectura limpia y la que trae gravedad de sensores distintos
    const half = (u, ms, amp) => (u >= 0 && u < ms ? amp * Math.sin(Math.PI * u / ms) : 0);
    for (const late of ['limpia', 'total']) for (const windup of [5, 6, 12, 18]) for (const lift of [0, 12, 20]) {
      const list = every(5, 600, windup, 500), d = new StrokeDetector(), at = [];
      let prev = 0;
      for (let i = 0; i < 4 * 60; i++) {
        const t = i / 60 * 1000; let x = 0;
        for (const [t0, w] of list) {
          const u = t - t0;
          x += -half(u, 110, w) + half(u - 110, 45, w * 110 / 45) + half(u + 300, 120, lift) - half(u + 180, 120, lift);
        }
        const a = late === 'limpia' ? prev : x, total = (late === 'total' ? prev : x) + G;
        prev = x;
        if (d.feed({ x: a, y: 0, z: 0 }, t, false, { x: total, y: 0, z: 0 })) at.push({ t });
      }
      expectOnTheStops(at, list, { slack: 34 });
    }
  });

  it('golpeando hacia abajo: suave después de fuerte, y regreso rápido de la mano', () => {
    for (const down of ['android', 'iphone']) {
      const list = [[200, 22], [550, 6]];
      expectOnTheStops(strokes(new StrokeDetector(), list, { down }), list);
      const fast = every(4, 400, 12);
      expectOnTheStops(strokes(new StrokeDetector(), fast, { down, back: 18, backMs: 100 }), fast);
    }
  });

  it('de lado, un levantón más suave que el golpe no suena una vez se sabe hacia dónde se golpea', () => {
    // subir unos 14 cm en 240 ms y frenar arriba pide unos 12 m/s²
    for (const windup of [6, 15]) for (const gap of [600, 800, 1000]) {
      const list = every(5, gap, windup, 400);
      const ev = strokes(new StrokeDetector(), list, { lift: 12, seconds: 5.2 });
      // el primer levantón no tiene con qué compararse y puede sonar; de ahí en adelante, solo los golpes
      const firstStop = list[0][0] + 110;
      expect(ev.filter((e) => e.t < firstStop).length).toBeLessThanOrEqual(1);
      expectOnTheStops(ev.filter((e) => e.t >= firstStop), list);
    }
  });

  it('un golpe suave justo después de uno fuerte también suena', () => {
    for (const [hard, soft, gap] of [[22, 6, 350], [18, 6, 300], [22, 8, 350]]) {
      const list = [[200, hard], [200 + gap, soft]];
      expectOnTheStops(strokes(new StrokeDetector(), list), list);
      expectOnTheStops(strokes(new StrokeDetector({ bothWays: true }), list), list);
    }
  });

  it('no suena con el celular quieto, girando la muñeca ni caminando', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    const count = (f, seconds, gravity) => {
      const d = new StrokeDetector(); let n = 0;
      for (let i = 0; i < seconds * 60; i++) { const t = i / 60 * 1000; if (d.feed(f(t), t, gravity)) n++; }
      return n;
    };
    expect(count(() => ({ x: rnd() * 1.5, y: rnd() * 1.5, z: rnd() * 1.5 }), 6, false)).toBe(0);
    // la gravedad cambia de eje al girar el celular, despacio y rápido
    expect(count((t) => ({ x: G * Math.sin(t / 1000), y: G * Math.cos(t / 1000), z: rnd() }), 8, true)).toBe(0);
    expect(count((t) => { const a = 0.8 * Math.sin(2 * Math.PI * t / 700); return { x: G * Math.sin(a), y: G * Math.cos(a), z: 0 }; }, 6, true)).toBe(0);
    // paso: golpe de talón hacia arriba y su rebote
    expect(count((t) => { const u = t % 550; return { x: 0, y: G + (u < 60 ? 14 * Math.sin(Math.PI * u / 60) : u < 180 ? -7 * Math.sin(Math.PI * (u - 60) / 120) : 0), z: 0 }; }, 5, true)).toBe(0);
  });

  it('la mano que tiembla al frenar no repite el golpe', () => {
    for (const opts of [{}, { bothWays: true }]) {
      const d = new StrokeDetector(opts), at = [];
      const half = (u, ms, amp) => (u >= 0 && u < ms ? amp * Math.sin(Math.PI * u / ms) : 0);
      for (let i = 0; i < 156; i++) {
        const t = i / 60 * 1000; let x = 0;
        for (const t0 of [300, 800, 1300, 1800]) {
          const u = t - t0;
          x += -half(u, 110, 14) + half(u - 110, 45, 14 * 110 / 45);
          if (u > 155 && u < 500) x -= 0.4 * 34 * Math.exp(-(u - 155) / 80) * Math.sin(2 * Math.PI * 12 * (u - 155) / 1000);
        }
        if (d.feed({ x, y: 0, z: 0 }, t)) at.push(t);
      }
      expect(at.length).toBe(4);
    }
  });

  it('el sacudón de un toque se puede olvidar: no fija el lado ni la fuerza', () => {
    const half = (u, ms, amp) => (u >= 0 && u < ms ? amp * Math.sin(Math.PI * u / ms) : 0);
    const run = (forget) => {
      const d = new StrokeDetector(), at = [];
      for (let i = 0; i < 72; i++) {
        const t = i / 60 * 1000;
        // sacudón fuerte hacia un lado y, medio segundo después, un golpe hacia el otro
        const x = -half(t - 100, 50, 12) + half(t - 150, 34, 28) + half(t - 700, 110, 8) - half(t - 810, 45, 8 * 110 / 45);
        if (d.feed({ x, y: 0, z: 0 }, t)) { at.push(t); if (forget && at.length === 1) d.forget(); }
      }
      return at;
    };
    expect(run(false).length).toBe(1); // sin olvidarlo, el sacudón deja el golpe mudo
    const d = new StrokeDetector();
    for (let i = 0; i < 30; i++) { const t = i / 60 * 1000; if (d.feed({ x: -half(t - 100, 50, 12) + half(t - 150, 34, 28), y: 0, z: 0 }, t)) d.forget(); }
    expect(d.ref).toBe(0); // ni la fuerza del sacudón queda como referencia
    const at = run(true);
    expect(at.length).toBe(2);
    expect(at[1]).toBeGreaterThanOrEqual(810);
  });

  it('la velocidad estimada no crece sin tope con un sensor desviado', () => {
    const d = new StrokeDetector();
    for (let i = 0; i < 300; i++) d.feed({ x: 6, y: 0, z: 0 }, i * 16.7);
    expect(Math.hypot(...d.v)).toBeLessThanOrEqual(4.001);
  });

  it('la velocidad que traía antes de una pausa del sensor no cuenta', () => {
    const d = new StrokeDetector();
    for (let i = 0; i < 8; i++) d.feed({ x: -14, y: 0, z: 0 }, i * 16.7); // el celular va andando
    expect(d.feed({ x: 0, y: 0, z: 0 }, 5000)).toBe(null);                // la app estuvo oculta 5 s
    expect(d.feed({ x: 12, y: 0, z: 0 }, 5017)).toBe(null);
  });

  it('golpes hacia el mismo lado no alternan; en las congas un vaivén enérgico suena en los dos extremos y alterna', () => {
    const same = strokes(new StrokeDetector({ bothWays: true }), every(3, 450, 10), { back: 3 });
    expect(same.length).toBe(3);
    expect(new Set(same.map((e) => e.dir)).size).toBe(1);
    const both = shake(new StrokeDetector({ bothWays: true }), { hz: 2.5, amp: 22, seconds: 2 });
    expect(both.length).toBeGreaterThanOrEqual(8); // 2,5 Hz x 2 s = 10 extremos
    expect(both.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < both.length; i++) expect(both[i].dir).toBe(-both[i - 1].dir);
    // un tambor solo se golpea hacia un lado: del mismo vaivén suena un extremo
    const one = shake(new StrokeDetector(), { hz: 2.5, amp: 22, seconds: 2 });
    expect(one.length).toBeGreaterThanOrEqual(4);
    expect(one.length).toBeLessThanOrEqual(5);
  });

  it('no suena con un movimiento lento, un arranque sin frenada ni un sacudón leve', () => {
    expect(shake(new StrokeDetector(), { hz: 1, amp: 6, seconds: 3 }).length).toBe(0);
    const d = new StrokeDetector(), ev = [];
    for (let i = 0; i < 60; i++) { // empujón fuerte hacia un lado que se apaga solo
      const t = i * 16.7, e = d.feed({ x: t < 150 ? 20 * Math.sin(Math.PI * t / 150) : 0, y: 0, z: 0 }, t);
      if (e) ev.push(e);
    }
    expect(ev.length).toBe(0);
    const j = new StrokeDetector(), jolt = [];
    // toque suave: pico corto y su rebote, sin recorrido. El sacudón de un toque firme sí
    // puede pasar el umbral: de ese se encarga main.js, que sabe cuándo hubo un toque.
    for (let i = 0; i < 60; i++) {
      const u = i * 16.7 - 200;
      const x = u >= 0 && u < 34 ? 9 * Math.sin(Math.PI * u / 34) : u >= 34 && u < 68 ? -7 * Math.sin(Math.PI * (u - 34) / 34) : 0;
      const e = j.feed({ x, y: 0, z: 0 }, i * 16.7);
      if (e) jolt.push(e);
    }
    expect(jolt.length).toBe(0);
  });

  it('más rápido suena más fuerte', () => {
    const soft = strokes(new StrokeDetector(), [[200, 6]])[0];
    const mid = strokes(new StrokeDetector(), [[200, 11]])[0];
    const hard = strokes(new StrokeDetector(), [[200, 18]])[0];
    expect(mid.intensity).toBeGreaterThan(soft.intensity + 0.08);
    expect(hard.intensity).toBeGreaterThan(mid.intensity + 0.08);
  });
});

describe('salida', () => {
  const c = softClipCurve();
  const at = (s) => c[Math.round(((s / 6 + 1) / 2) * (c.length - 1))]; // 6 = SPAN
  it('no cambia lo que va suave', () => {
    for (const s of [0, 0.1, -0.25, 0.4]) expect(at(s)).toBeCloseTo(s, 2);
  });
  it('nunca pasa del tope y crece sin saltos', () => {
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThanOrEqual(c[i - 1]);
    expect(Math.max(...c)).toBeLessThanOrEqual(0.78);
    expect(c[0]).toBeCloseTo(-c[c.length - 1], 6);
  });
  it('los niveles por grupo son de grupos que existen', () => {
    for (const g of Object.keys(TRIM)) expect(GROUPS[g]).toBeGreaterThan(0);
  });
});

describe('ScrapeTracker', () => {
  it('cuenta surcos según la distancia recorrida', () => {
    const s = new ScrapeTracker({ ridge: 10 });
    let ridges = 0;
    for (let i = 0; i <= 20; i++) ridges += s.move(i * 5, i * 16).ridges;
    expect(ridges).toBe(10); // 100 px / 10 px
  });

  it('avisa el arranque y cada cambio de dirección', () => {
    const s = new ScrapeTracker();
    const flags = [];
    const path = [0, 20, 40, 60, 40, 20, 0, 20];
    path.forEach((p, i) => flags.push(s.move(p, i * 16).reversed));
    expect(flags).toEqual([false, true, false, false, true, false, false, true]);
  });

  it('raspa más fuerte cuando el dedo va más rápido', () => {
    const run = (step) => {
      const s = new ScrapeTracker();
      let level = 0;
      for (let i = 0; i < 12; i++) level = s.move(i * step, i * 16).level;
      return level;
    };
    expect(run(30)).toBeGreaterThan(run(6));
    expect(run(200)).toBe(1);
  });

  it('se apaga cuando el dedo se queda quieto', () => {
    const s = new ScrapeTracker();
    for (let i = 0; i < 10; i++) s.move(i * 20, i * 16);
    let level = 1;
    for (let k = 1; k <= 8; k++) level = s.idle(160 + k * 80);
    expect(level).toBeLessThan(0.02);
  });
});

describe('Spring', () => {
  it('vuelve al reposo después de un golpe', () => {
    const s = new Spring(300, 15);
    s.kick(5);
    let peak = 0;
    for (let i = 0; i < 180; i++) peak = Math.max(peak, Math.abs(s.step(1 / 60)));
    expect(peak).toBeGreaterThan(0.05);
    expect(Math.abs(s.x)).toBeLessThan(0.001);
  });
});

describe('sonidos', () => {
  it('afina por semitonos', () => {
    expect(semis(12)).toBeCloseTo(2);
    expect(semis(-12)).toBeCloseTo(0.5);
    expect(semis(0)).toBe(1);
  });

  it('cada toma que usa la app existe en el guion de descarga', () => {
    for (const name of ALL_FILES) expect(SOUNDS, name).toHaveProperty(name);
    expect(ALL_FILES.length).toBe(Object.keys(SOUNDS).length);
  });

  it('cada toma está en public/sounds', () => {
    for (const name of ALL_FILES) expect(existsSync(`public/sounds/${name}.mp3`), name).toBe(true);
  });

  it('los grupos traen varias tomas para no sonar repetido', () => {
    for (const g of Object.keys(GROUPS)) expect(filesOf(g).length).toBeGreaterThanOrEqual(2);
    expect(SINGLES).toHaveLength(14);
  });
});

describe('flauta', () => {
  // ocho huecos con un espacio mayor entre las dos manos, como en la app
  const centers = [0, 80, 160, 240, 350, 430, 510, 590];

  it('cada hueco responde a su franja', () => {
    centers.forEach((c, i) => {
      expect(pickHole(c, centers)).toBe(i);
      expect(pickHole(c + 30, centers)).toBe(i);
      expect(pickHole(c - 30, centers)).toBe(i);
    });
  });

  it('un toque lejos de las puntas no suena', () => {
    expect(pickHole(-200, centers)).toBe(-1);
    expect(pickHole(900, centers)).toBe(-1);
    expect(pickHole(-40, centers)).toBe(0); // media franja por fuera todavía cuenta
  });

  it('el dedo no salta de hueco por temblar en el borde', () => {
    expect(pickHole(41, centers)).toBe(1);        // sin dedo previo gana el más cercano
    expect(pickHole(41, centers, 0)).toBe(0);     // el que ya estaba se queda
    expect(pickHole(60, centers, 0)).toBe(1);     // un deslizamiento claro sí cambia
    expect(pickHole(900, centers, 7)).toBe(7);    // salirse por la punta conserva la nota
  });

  it('suena el último hueco tapado y al soltar vuelve al anterior', () => {
    const f = new Fingering();
    expect(f.hole).toBe(-1);
    expect(f.down(1, 4)).toBe(4);
    expect(f.down(2, 5)).toBe(5);
    expect(f.up(2)).toBe(4);
    expect(f.up(1)).toBe(-1);
  });

  it('deslizar un dedo cambia su nota y soltar otro no la pisa', () => {
    const f = new Fingering();
    f.down(1, 2); f.down(2, 6);
    expect(f.move(1, 3)).toBe(3);   // el dedo que se movió pasa a ser el último
    expect(f.move(1, 3)).toBe(3);   // sin cambio no reordena
    expect(f.up(2)).toBe(3);
    expect(f.holeOf(1)).toBe(3);
    expect(f.holeOf(9)).toBe(-1);
    f.clear();
    expect(f.hole).toBe(-1);
  });
});
