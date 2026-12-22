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
  cencerro: 4, cencerro_tapa: 2, campana: 3,
};
export const SINGLES = [
  'flauta_C5', 'flauta_E5', 'flauta_A5', 'flauta_C6',
  'quena_A4', 'quena_C5', 'quena_D5', 'quena_E5', 'quena_G5', 'quena_A5',
  'trompeta_C4', 'trompeta_Eb4', 'trompeta_G4', 'trompeta_Bb4',
];

export const filesOf = (group) =>
  group in GROUPS
    ? Array.from({ length: GROUPS[group] }, (_, i) => `${group}_${i + 1}`)
    : [group];

export const ALL_FILES = [...Object.keys(GROUPS).flatMap(filesOf), ...SINGLES];

/**
 * Salida. Un celular no deja que una página le suba el volumen, así que la app aprovecha
 * todo el margen que tiene: sube la señal y la topa con un recorte suave. Por fuerte o
 * seguido que se toque, la salida se queda en el tope en vez de romperse, y al apretar los
 * golpes graves les saca armónicos que el parlante pequeño de un celular sí reproduce.
 */
export const DRIVE = 2.4;  // ganancia antes del tope
const SPAN = 6;            // el recorte sigue siendo suave hasta SPAN veces el tope
// el tope queda bajo 1 porque el filtro del sobremuestreo rebota un poco por encima
export function softClipCurve(n = 4097, knee = 0.42, ceiling = 0.78) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = ((i / (n - 1)) * 2 - 1) * SPAN, a = Math.abs(s);
    c[i] = Math.sign(s) * (a <= knee ? a : knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
  }
  return c;
}
export function outputChain(c, { drive = DRIVE, lowCut = 70 } = {}) {
  const input = c.createGain();
  input.gain.value = drive / SPAN;
  // lo que hay por debajo no suena en un celular y solo le quita margen al tope
  const hp = c.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = lowCut;
  hp.Q.value = -3; // en este filtro Q va en dB: -3 dB es la caída sin resalte
  const shaper = c.createWaveShaper();
  shaper.curve = softClipCurve();
  shaper.oversample = '2x';
  if (lowCut > 0) input.connect(hp).connect(shaper); else input.connect(shaper);
  return { input, output: shaper };
}

/**
 * Nivel por grupo de tomas, sobre lo que pide cada instrumento. Los tambores van más
 * fuertes: su sonido es grave, y en un celular se pierde si no entra con fuerza al tope.
 */
export const TRIM = {
  conga: 1.6, tumba: 1.6, conga_tapa: 1.3, tumba_tapa: 1.3,
  caja: 1.4, caja_tapa: 1.4, tambor: 1.6, tambora: 1.5, tambora_grave: 1.5,
  // maracas, guacharaca y claves son golpes cortos de poco cuerpo: medían las más bajitas
  maraca: 1.6, guiro_corto: 1.7, guiro_largo: 1.7, guiro_golpe: 1.7, claves: 1.4,
};

export class AudioEngine {
  constructor(base = './sounds/') {
    this.base = base;
    this.ctx = null;
    this.buffers = new Map(); // nombre -> {buffer, offset}
    this.pending = new Map();
    this.last = new Map();
    this.log = []; // últimos golpes, para pruebas
    this.trim = { ...TRIM };
    this.serial = 0;  // cuenta de golpes tocados
    this.recent = []; // los últimos, por si hay que retirar alguno
  }

  /** Debe llamarse dentro de un toque del usuario (exigencia de iPhone). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const c = this.ctx;
      const chain = outputChain(c);
      this.master = chain.input;
      this.out = chain.output;
      this.out.connect(c.destination);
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
    g.gain.value = (o.gain ?? 1) * (this.trim[group] ?? 1) * (1 - Math.random() * 0.08);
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
    const voice = {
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
    this.recent.push({ n: ++this.serial, voice });
    if (this.recent.length > 12) this.recent.shift();
    return voice;
  }

  /** Marca el momento: lo que suene después se puede retirar con `cancelSince`. */
  mark() { return this.serial; }

  /** Apaga en seco lo que sonó después de la marca. */
  cancelSince(mark) {
    for (const r of this.recent) if (r.n > mark) r.voice.stop(0.012);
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
