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
 * Golpes al aire: cada uno es un arranque (aceleración hacia un lado) y una frenada seca
 * (hacia el otro). `strokes` trae [inicio en ms, fuerza del arranque, fuerza de la frenada].
 */
function strokes(detector, list, { seconds = 2, startMs = 110, stopMs = 60, gravity = false } = {}) {
  const events = [];
  for (let i = 0; i < seconds * 60; i++) {
    const t = (i / 60) * 1000;
    let x = 0;
    for (const [t0, start, stop] of list) {
      const u = t - t0;
      if (u >= 0 && u < startMs) x -= start * Math.sin(Math.PI * u / startMs);
      else if (u >= startMs && u < startMs + stopMs) x += stop * Math.sin(Math.PI * (u - startMs) / stopMs);
    }
    const ev = detector.feed({ x, y: gravity ? 9.81 : 0, z: 0 }, t, gravity);
    if (ev) events.push({ ...ev, t });
  }
  return events;
}

describe('golpe de tambor al aire', () => {
  // el arranque dura 110 ms: la frenada empieza 110 ms después del inicio del golpe
  it('un golpe suave suena una vez, en la frenada', () => {
    const ev = strokes(new StrokeDetector(), [[200, 7, 24]]);
    expect(ev.length).toBe(1);
    expect(ev[0].t).toBeGreaterThan(310);
    expect(ev[0].t).toBeLessThan(360);
  });

  it('un golpe fuerte también suena una vez y en la frenada, no en el arranque', () => {
    for (const startMs of [110, 180]) {
      const ev = strokes(new StrokeDetector(), [[200, 18, 34]], { startMs });
      expect(ev.length).toBe(1);
      expect(ev[0].t).toBeGreaterThan(200 + startMs);
    }
    // el detector de las maracas daría dos: por eso los tambores usan otro
    expect(strokes(new ShakeDetector(), [[200, 18, 34]], { startMs: 180 }).length).toBe(2);
  });

  it('cuatro golpes seguidos dan cuatro sonidos, con o sin gravedad en el dato', () => {
    const list = [0, 1, 2, 3].map((k) => [100 + k * 400, 8, 26]);
    expect(strokes(new StrokeDetector(), list).length).toBe(4);
    expect(strokes(new StrokeDetector(), list, { gravity: true }).length).toBe(4);
  });

  it('golpes hacia el mismo lado no alternan; ida y vuelta sí', () => {
    const same = strokes(new StrokeDetector(), [0, 1, 2].map((k) => [100 + k * 400, 8, 26]));
    expect(new Set(same.map((e) => e.dir)).size).toBe(1);
    const both = shake(new StrokeDetector(), { hz: 2.5, amp: 22, seconds: 2 });
    expect(both.length).toBeGreaterThanOrEqual(8); // 2,5 Hz x 2 s = 10 extremos, el primero es arranque
    for (let i = 1; i < both.length; i++) expect(both[i].dir).toBe(-both[i - 1].dir);
  });

  it('un movimiento suave o el sacudón de tocar la pantalla no cuentan', () => {
    expect(strokes(new StrokeDetector(), [[200, 4, 9]], { stopMs: 34 }).length).toBe(0);
    expect(shake(new StrokeDetector(), { hz: 1.5, amp: 8, seconds: 2 }).length).toBe(0);
  });

  it('más fuerte suena más fuerte', () => {
    const soft = strokes(new StrokeDetector(), [[200, 6, 16]])[0];
    const hard = strokes(new StrokeDetector(), [[200, 16, 40]])[0];
    expect(hard.intensity).toBeGreaterThan(soft.intensity + 0.1);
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
    expect(Math.max(...c)).toBeLessThanOrEqual(0.82);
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
    expect(SINGLES).toHaveLength(4);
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
