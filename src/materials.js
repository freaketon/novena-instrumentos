// Materiales físicos y texturas pintadas en lienzo (sin archivos de imagen).
import * as THREE from 'three';

const rand = (seed) => {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

function canvasTex(w, h, draw, { repeat = [1, 1], color = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Veta de madera: vetas largas a lo alto de la textura. */
function woodMaps(base, dark, seed = 1, repeat = [1, 1]) {
  const paint = (mode) => (g, w, h) => {
    const r = rand(seed);
    g.fillStyle = mode === 'color' ? base : '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, wd = 0.6 + r() * 3.2, a = 0.05 + r() * 0.2;
      g.strokeStyle = mode === 'color'
        ? hexA(dark, a)
        : `rgba(${r() > 0.5 ? 40 : 200},${r() > 0.5 ? 40 : 200},${r() > 0.5 ? 40 : 200},${a})`;
      g.lineWidth = wd;
      g.beginPath();
      let y = 0, xx = x;
      g.moveTo(xx, 0);
      const wob = 2 + r() * 10, f = 0.004 + r() * 0.01, ph = r() * 6;
      while (y < h) { y += 16; xx = x + Math.sin(y * f + ph) * wob; g.lineTo(xx, y); }
      g.stroke();
    }
    if (mode === 'color') {
      for (let i = 0; i < 5; i++) { // nudos suaves
        const x = r() * w, y = r() * h, rx = 6 + r() * 14;
        const gr = g.createRadialGradient(x, y, 0, x, y, rx * 3);
        gr.addColorStop(0, hexA(dark, 0.35)); gr.addColorStop(1, hexA(dark, 0));
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, rx * 3, 0, 0, 7); g.fill();
      }
    }
  };
  return {
    map: canvasTex(512, 512, paint('color'), { repeat }),
    bumpMap: canvasTex(512, 512, paint('bump'), { repeat, color: false }),
  };
}

function hexA(hex, a) {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}

/** Parche de cuero: crema con manchas, más gastado en el centro. */
function skinMap(seed = 3, tone = '#e4d3ae') {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rand(seed);
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, s = 4 + r() * 46;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      const warm = r() > 0.5;
      gr.addColorStop(0, warm ? 'rgba(196,160,104,0.07)' : 'rgba(255,252,240,0.08)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    // desgaste donde pegan las manos
    const c = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.36);
    c.addColorStop(0, 'rgba(150,112,62,0.28)');
    c.addColorStop(0.6, 'rgba(170,132,80,0.10)');
    c.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = c; g.fillRect(0, 0, w, h);
    // borde más oscuro, donde el cuero dobla sobre el aro
    const e = g.createRadialGradient(w / 2, h / 2, w * 0.4, w / 2, h / 2, w * 0.5);
    e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(96,66,30,0.35)');
    g.fillStyle = e; g.fillRect(0, 0, w, h);
  });
}

/** Franjas pintadas a mano para maracas: u alrededor, v a lo largo. */
export function bandsTexture(base, accents) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const band = (y, hh, col) => { g.fillStyle = col; g.fillRect(0, y, w, hh); };
    band(h * 0.30, h * 0.035, accents[0]);
    band(h * 0.66, h * 0.035, accents[0]);
    band(h * 0.345, h * 0.305, accents[1]);
    // rombos y puntos
    const n = 8, cw = w / n, cy = h * 0.497;
    for (let i = 0; i < n; i++) {
      const cx = cw * (i + 0.5);
      g.fillStyle = accents[2];
      g.beginPath();
      g.moveTo(cx, cy - h * 0.1); g.lineTo(cx + cw * 0.33, cy);
      g.lineTo(cx, cy + h * 0.1); g.lineTo(cx - cw * 0.33, cy); g.closePath(); g.fill();
      g.fillStyle = accents[0];
      g.beginPath(); g.arc(cx, cy, cw * 0.09, 0, 7); g.fill();
      g.beginPath(); g.arc(cx + cw / 2, cy - h * 0.085, cw * 0.06, 0, 7); g.fill();
      g.beginPath(); g.arc(cx + cw / 2, cy + h * 0.085, cw * 0.06, 0, 7); g.fill();
    }
  });
}

let cache;
/** Materiales compartidos por todos los instrumentos. */
export function materials() {
  if (cache) return cache;
  const wood = (base, dark, seed, repeat, extra = {}) => new THREE.MeshPhysicalMaterial({
    ...woodMaps(base, dark, seed, repeat), bumpScale: 0.6,
    roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28, ...extra,
  });
  const lacquer = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, ...extra,
  });
  const metal = (color, roughness = 0.22) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
  cache = {
    woodLight: wood('#c9995a', '#6f451c', 11, [2, 1]),
    woodHoney: wood('#b8762f', '#5a300f', 23, [2, 1]),
    woodDark: wood('#6b3a1e', '#2a1206', 37, [3, 1]),
    woodRose: wood('#6a2913', '#1d0703', 41, [1, 2], { roughness: 0.34, clearcoat: 0.7 }),
    cane: wood('#d8b56a', '#8a6424', 53, [4, 1], { roughness: 0.5, clearcoat: 0.3 }),
    redWood: wood('#a3181c', '#4a0508', 61, [3, 1], { clearcoat: 1, clearcoatRoughness: 0.08, roughness: 0.3 }),
    greenWood: wood('#14633c', '#052414', 67, [3, 1], { clearcoat: 1, clearcoatRoughness: 0.08, roughness: 0.3 }),
    red: lacquer('#b0141c'),
    green: lacquer('#0f6a3e'),
    ivory: lacquer('#efe6d2', { roughness: 0.3, clearcoat: 0.6 }),
    brown: lacquer('#3b2416', { roughness: 0.3, clearcoat: 0.6 }),
    skin: new THREE.MeshPhysicalMaterial({ map: skinMap(3), roughness: 0.62, sheen: 0.4, sheenRoughness: 0.6 }),
    skinDark: new THREE.MeshPhysicalMaterial({ map: skinMap(9, '#d8c298'), roughness: 0.6, sheen: 0.4 }),
    brass: metal('#e2b455', 0.2),
    gold: metal('#f0c558', 0.14),
    steel: metal('#d9dde2', 0.16),
    chrome: metal('#f2f4f6', 0.06),
    iron: metal('#55595e', 0.45),
    rope: new THREE.MeshStandardMaterial({ color: '#efe7d3', roughness: 0.95 }),
    leather: new THREE.MeshStandardMaterial({ color: '#7b2a1c', roughness: 0.7 }),
    black: new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.6 }),
  };
  return cache;
}
