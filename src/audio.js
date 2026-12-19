// Motor de sonido: grabaciones reales, varias tomas por golpe, latencia mínima.

/** Grupos de tomas: nombre -> cuántas variantes hay en public/sounds. */
export const GROUPS = {
  maraca: 5,
  pandereta_baja: 4, pandereta_sube: 4, pandereta_golpe: 4,
  cascabel: 5, cascabel_b: 2,
  triangulo: 4, triangulo_mudo: 4,
  claves: 4,
  guiro_corto: 5, guiro_largo: 2, guiro_golpe: 2,
  conga: 4, conga_tapa: 2, tumba: 4, tumba_tapa: 2,
  caja: 4, caja_tapa: 2, aro: 4,
  tambor: 4, tambora: 4, tambora_grave: 2, palo: 3,
};
export const SINGLES = ['flauta_C5', 'flauta_E5', 'flauta_A5', 'flauta_C6'];

export const filesOf = (group) =>
  group in GROUPS
    ? Array.from({ length: GROUPS[group] }, (_, i) => `${group}_${i + 1}`)
    : [group];

export const ALL_FILES = [...Object.keys(GROUPS).flatMap(filesOf), ...SINGLES];

export class AudioEngine {
  constructor(base = './sounds/') {
    this.base = base;
    this.ctx = null;
    this.buffers = new Map(); // nombre -> {buffer, offset}
    this.pending = new Map();
    this.last = new Map();
    this.log = []; // últimos golpes, para pruebas
  }

  /** Debe llamarse dentro de un toque del usuario (exigencia de iPhone). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = 0.9;
      this.limiter = c.createDynamicsCompressor();
      this.limiter.threshold.value = -8;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 8;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.12;
      this.master.connect(this.limiter).connect(c.destination);
      // un poco de sala para que no suene seco de parlante de celular
      this.reverb = c.createConvolver();
      this.reverb.buffer = this.#room(1.1);
      this.wet = c.createGain();
      this.wet.gain.value = 0.16;
      this.reverb.connect(this.wet).connect(this.master);
      // En iPhone, que suene aunque el botón de silencio esté puesto.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    }
    this.wake();
    // un búfer mudo termina de despertar el audio en iOS
    const s = this.ctx.createBufferSource();
    s.buffer = this.ctx.createBuffer(1, 1, 22050);
    s.connect(this.ctx.destination);
    s.start(0);
  }

  /** Despierta el audio si el sistema lo pausó (llamada, bloqueo, alarma). */
  wake() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  #room(seconds) {
    const c = this.ctx, n = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const white = Math.random() * 2 - 1;
        lp += (white - lp) * (0.55 - 0.4 * t); // se oscurece al decaer
        d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1);
      }
    }
    return buf;
  }

  load(name) {
    if (this.buffers.has(name)) return Promise.resolve();
    if (this.pending.has(name)) return this.pending.get(name);
    const p = fetch(`${this.base}${name}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); })
      .then((ab) => new Promise((ok, bad) => this.ctx.decodeAudioData(ab, ok, bad)))
      .then((buffer) => {
        this.buffers.set(name, { buffer, offset: onsetOf(buffer) });
        this.pending.delete(name);
      })
      // si falla (mala señal), que el próximo intento vuelva a pedirlo
      .catch((err) => { this.pending.delete(name); throw err; });
    this.pending.set(name, p);
    return p;
  }

  loadGroups(groups) {
    return Promise.all(groups.flatMap(filesOf).map((n) => this.load(n)));
  }

  /** Elige una toma del grupo sin repetir la anterior. */
  #pick(group) {
    const files = filesOf(group).filter((n) => this.buffers.has(n));
    if (!files.length) return null;
    if (files.length === 1) return files[0];
    let n;
    do { n = files[Math.floor(Math.random() * files.length)]; } while (n === this.last.get(group));
    this.last.set(group, n);
    return n;
  }

  /**
   * Toca un golpe. Devuelve un control para apagarlo.
   * @param {string} group
   * @param {{gain?:number, rate?:number, pan?:number, humanize?:number, wet?:number, offset?:number, loop?:boolean}} o
   */
  play(group, o = {}) {
    if (!this.ctx) return null;
    // con el audio pausado los golpes se acumularían y sonarían todos juntos al volver
    if (this.ctx.state !== 'running') { this.wake(); return null; }
    const name = this.#pick(group);
    if (!name) return null;
    const { buffer, offset } = this.buffers.get(name);
    this.log.push(name); if (this.log.length > 64) this.log.shift();
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const h = o.humanize ?? 0.012;
    src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * h);
    const g = c.createGain();
    g.gain.value = (o.gain ?? 1) * (1 - Math.random() * 0.08);
    let node = src.connect(g);
    if (o.pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = o.pan;
      node = node.connect(p);
    }
    node.connect(this.master);
    if ((o.wet ?? 1) > 0) {
      const send = c.createGain();
      send.gain.value = o.wet ?? 1;
      node.connect(send).connect(this.reverb);
    }
    if (o.loop) {
      src.loop = true;
      src.loopStart = offset + 0.05;
      src.loopEnd = buffer.duration - 0.08;
    }
    src.start(t, offset + (o.offset ?? 0));
    let stopped = false;
    return {
      gain: g.gain,
      rate: src.playbackRate,
      ctx: c,
      stop(release = 0.06) {
        if (stopped) return;
        stopped = true;
        const now = c.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, release / 3);
        src.stop(now + release * 2 + 0.02);
      },
    };
  }
}

/** Primer instante con señal: así el golpe suena en el momento del toque. */
export function onsetOf(buffer, threshold = 0.02) {
  const d = buffer.getChannelData(0);
  const limit = Math.min(d.length, Math.floor(buffer.sampleRate * 0.25));
  for (let i = 0; i < limit; i++) {
    if (Math.abs(d[i]) > threshold) {
      return Math.max(0, i / buffer.sampleRate - 0.0015);
    }
  }
  return 0;
}
