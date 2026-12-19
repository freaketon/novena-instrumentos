// Descarga las grabaciones (VSCO-2 CE, CC0) y las prepara para la app.
// Uso: node scripts/sounds.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(root, 'raw');
const OUT = join(root, 'public', 'sounds');
const BASE = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/';
const P = 'Percussion/';
const W = 'VSCO 1 Percussion/varWood/';
const D = 'VSCO 1 Percussion/drums/';
const F = 'Woodwinds/Flute/susNV/';

// nombre de salida -> [ruta de origen, duración máxima en segundos]
const rr = (name, pattern, variants, max) =>
  Object.fromEntries(variants.map((v, i) => [`${name}_${i + 1}`, [pattern.replace('*', v), max]]));

export const SOUNDS = {
  ...rr('maraca', W + 'maraca*.wav', ['1', '2', '3', '4', '5'], 0.6),
  ...rr('pandereta_baja', W + 'tambourine_down*.wav', ['_2', '_3', '_4', '_6'], 0.9),
  ...rr('pandereta_sube', W + 'tambourine_up*.wav', ['_2', '_3', '_4', '_6'], 0.9),
  ...rr('pandereta_golpe', P + 'Tamb1-Hit_*_Sum.wav', ['v1_rr1', 'v1_rr2', 'v2_rr1', 'v2_rr2'], 1.2),
  ...rr('cascabel', 'Miscellania Raw/Misc 2/sleighbell1_hit_*.wav', ['1', '2', '3', 'loud_1', 'loud_2'], 1.4),
  ...rr('cascabel_b', P + 'Sleighbells_Hit_v1_*_Mid.wav', ['rr1', 'rr2'], 1.4),
  ...rr('triangulo', P + 'Triangle6-Hit_*_Sum.wav', ['v1_rr1', 'v1_rr2', 'v2_rr1', 'v2_rr2'], 4.5),
  ...rr('triangulo_mudo', P + 'Triangle6-HitM_*_Sum.wav', ['v1_rr1', 'v1_rr2', 'v2_rr1', 'v2_rr2'], 0.8),
  ...rr('claves', P + 'Claves1_Hit_*_Sum.wav', ['v2_rr1', 'v2_rr2', 'v3_rr1', 'v3_rr2'], 0.6),
  ...rr('guiro_corto', W + 'guiro_short*.wav', ['', '2', '3', '4', '5'], 0.7),
  ...rr('guiro_largo', W + 'guiro_long*.wav', ['', '2'], 1.6),
  ...rr('guiro_golpe', P + 'Guiro-Hit_v1_*_Sum.wav', ['rr1', 'rr2'], 0.4),
  ...rr('conga', P + 'Conga-HitN_*_Sum.wav', ['v2_rr1', 'v2_rr2', 'v3_rr1', 'v3_rr2'], 1.4),
  ...rr('conga_tapa', P + 'Conga-Tap1_v1_*_Sum.wav', ['rr1', 'rr2'], 0.6),
  ...rr('tumba', P + 'Tumba-HitN_*_Sum.wav', ['v2_rr1', 'v2_rr2', 'v3_rr1', 'v3_rr2'], 1.6),
  ...rr('tumba_tapa', P + 'Tumba-Tap1_v1_*_Sum.wav', ['rr1', 'rr2'], 0.6),
  ...rr('caja', P + 'Quinto-HitN_*_Sum.wav', ['v2_rr1', 'v2_rr2', 'v3_rr1', 'v3_rr2'], 1.2),
  ...rr('caja_tapa', P + 'Quinto-Tap1_v1_*_Sum.wav', ['rr1', 'rr2'], 0.5),
  ...rr('aro', D + 'snare/drum1/snare1_click*.wav', ['', '2', '3', '4'], 0.4),
  ...rr('tambor', D + 'tenor/tenor_higher/tenorH_*.wav', ['f_1', 'f_2', 'f_3', 'mf_1'], 1.4),
  ...rr('tambora', D + 'tenor/tenor_lower/tenor_*.wav', ['f_1', 'f_2', 'mf_1', 'mf_2'], 1.8),
  ...rr('tambora_grave', D + 'bass/bdrum_muted_*.wav', ['mf_1', 'ff_1'], 1.6),
  ...rr('palo', W + 'wood_click*.wav', ['_f', '_f2', '3'], 0.4),
  // La librería nombra las octavas una por debajo: su "C4" suena a 523 Hz (do5).
  flauta_C5: [F + 'LDFlute_susNV_C4_v1_1.wav', 3.2],
  flauta_E5: [F + 'LDFlute_susNV_E4_v1_1.wav', 3.2],
  flauta_A5: [F + 'LDFlute_susNV_A4_v1_1.wav', 3.2],
  flauta_C6: [F + 'LDFlute_susNV_C5_v1_1.wav', 3.2],
};

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(RAW, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const report = [];
  for (const [name, [src, max]] of Object.entries(SOUNDS)) {
    const raw = join(RAW, name + '.wav');
    if (!existsSync(raw)) {
      const url = BASE + src.split('/').map(encodeURIComponent).join('/');
      run('curl', ['-sfL', '-o', raw, url]);
    }
    // 1) mide el pico de la grabación original (vienen muy bajas) y sube a -1.5 dBFS
    const m = measure(raw).match(/max_volume: (-?[\d.]+) dB/);
    const peak = m ? parseFloat(m[1]) : 0;
    const gain = Math.min(36, -1.5 - peak);
    // 2) quita el silencio inicial, pasa a mono, recorta y cierra con fundido
    const fade = Math.min(0.25, max * 0.3);
    const out = join(OUT, name + '.mp3');
    run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ac', '1', '-ar', '44100', '-af',
      `volume=${gain.toFixed(2)}dB,silenceremove=start_periods=1:start_threshold=-34dB:start_silence=0.002,atrim=0:${max},afade=t=out:st=${max - fade}:d=${fade}`,
      '-c:a', 'libmp3lame', '-b:a', '112k', out]);
    report.push({ name, src, peak_in: peak, gain: +gain.toFixed(2), kb: Math.round(statSync(out).size / 1024) });
  }
  writeFileSync(join(RAW, 'report.json'), JSON.stringify(report, null, 1));
  const total = report.reduce((a, r) => a + r.kb, 0);
  console.log(`${report.length} sonidos, ${total} KB`);
  console.log(report.filter((r) => r.gain > 18).map((r) => `${r.name} +${r.gain}dB`).join('\n'));
}

function measure(file) {
  // ffmpeg escribe las medidas en stderr
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  return String(r.stderr || '');
}
