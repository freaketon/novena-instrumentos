import './style.css';
import { Stage } from './stage.js';
import { AudioEngine, ALL_FILES } from './audio.js';
import { ShakeDetector } from './gestures.js';
import { materials } from './materials.js';
import { FACTORIES } from './instruments/index.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#stage');
const stage = new Stage(canvas);
const audio = new AudioEngine(import.meta.env.BASE_URL + 'sounds/');
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
const ctx = { audio, stage, M: materials(), buzz };

// ---------- fondo: luces de navidad desenfocadas ----------
{
  const bg = $('#bg');
  const colors = ['#f0c558', '#ff5a4d', '#2fd08a', '#ffd9a0', '#f0c558', '#ff8c6b'];
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 22; i++) {
    const el = document.createElement('i');
    const size = 26 + r() * 90;
    const y = r() < 0.5 ? r() * 30 : 62 + r() * 38; // arriba y abajo, deja limpio el centro
    el.style.cssText = `left:${r() * 100}%;top:${y}%;width:${size}px;height:${size}px;margin:-${size / 2}px;` +
      `--c:${colors[i % colors.length]};--o:${0.16 + r() * 0.3};--blur:${6 + r() * 16}px;` +
      `--d:${10 + r() * 14}s;--g:${3 + r() * 5}s;--dx:${(r() - 0.5) * 40}px;--dy:${(r() - 0.5) * 40}px;`;
    bg.appendChild(el);
  }
}

// acceso para pruebas
let current = null;
const app = window.novena = { stage, audio, select, onMotion, get current() { return current; }, motion: null, ready: null, failed: 0 };

// ---------- instrumentos y carrusel ----------
const instruments = FACTORIES.map((f) => f(ctx));
app.instruments = instruments;
const rail = $('#rail');
const pads = $('#pads');

for (const inst of instruments) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.id = inst.id;
  b.setAttribute('aria-pressed', 'false');
  b.innerHTML = `<div class="thumb"><img alt="" src="${stage.thumbnail(inst)}"></div><span>${inst.short || inst.name}</span>`;
  b.addEventListener('click', () => select(inst.id));
  rail.appendChild(b);
  inst.button = b;
}

function select(id, { instant = false } = {}) {
  const inst = instruments.find((i) => i.id === id) || instruments[0];
  if (inst === current) return;
  current?.leave?.();
  current = inst;
  for (const i of instruments) i.button.setAttribute('aria-pressed', String(i === inst));
  inst.button.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', inline: sideways.matches ? 'nearest' : 'center', block: sideways.matches ? 'center' : 'nearest' });
  buildPads(inst);
  stage.margin = marginFor(inst);
  stage.show(inst);
  const top = $('#top');
  top.classList.add('swap');
  setTimeout(() => {
    $('#name').textContent = inst.name;
    $('#hint').textContent = hintOf(inst);
    top.classList.remove('swap');
  }, instant ? 0 : 160);
  if (audio.ctx) audio.loadGroups(inst.sounds).catch(() => {});
  try { localStorage.setItem('novena:instrumento', inst.id); } catch {}
}

// Celular acostado: el carrusel pasa al costado y el título se compacta.
const sideways = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
function marginFor(inst) {
  // Se mide el espacio libre real entre el título y el carrusel (o las notas de la flautica):
  // cada celular tiene otra altura y otros bordes seguros.
  const H = canvas.clientHeight || window.innerHeight;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const top = clamp($('#top').getBoundingClientRect().bottom / H + 0.02, 0.1, 0.34);
  let bottom = 0.05;
  if (inst.pads) bottom = (H - pads.getBoundingClientRect().top) / H + (sideways.matches ? 0.05 : 0.06);
  else if (!sideways.matches) bottom = (H - rail.getBoundingClientRect().top) / H + 0.045;
  return { top, bottom: clamp(bottom, 0.05, 0.5) };
}
function relayout() {
  if (current) stage.margin = marginFor(current);
  stage.resize();
}

function hintOf(inst) {
  return (app.motion && app.motion !== 'ok' && inst.hintTouch) || inst.hint;
}

function buildPads(inst) {
  pads.replaceChildren();
  pads.hidden = !inst.pads;
  if (!inst.pads) return;
  inst.pads.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `${p.label}<small>${p.sub || ''}</small>`;
    const down = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); inst.padDown(i); };
    const up = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); inst.padUp(i); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    pads.appendChild(b);
  });
}

// ---------- toques ----------
const drags = new Map();
const held = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (!current || !audio.ctx) return;
  e.preventDefault();
  // la guacharaca sigue un solo dedo: dos a la vez se pisan
  if (current.dragMove && drags.size) return;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  const hit = stage.pick(e.clientX, e.clientY);
  const info = {
    zone: hit?.zone ?? current.defaultZone,
    point: hit?.point ?? null,
    strength: 0.78 + Math.random() * 0.22,
    x: e.clientX, y: e.clientY, t: e.timeStamp, missed: !hit,
  };
  current.hit(info.zone, info);
  held.set(e.pointerId, info.zone);
  if (current.dragMove) drags.set(e.pointerId, true);
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  if (!drags.has(e.pointerId) || !current?.dragMove) return;
  // en celulares llegan varias muestras por cuadro: se usan todas
  const got = e.getCoalescedEvents?.() ?? [];
  const list = got.length ? got : [e];
  list.forEach((c, i) => current.dragMove({ x: c.clientX, y: c.clientY, t: c.timeStamp || e.timeStamp, last: i === list.length - 1 }));
});
const endDrag = (e) => {
  if (held.has(e.pointerId)) { current?.release?.(held.get(e.pointerId)); held.delete(e.pointerId); }
  if (drags.delete(e.pointerId)) current?.dragEnd?.();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', endDrag);

// Si el sistema se traga el final del toque (notificación, llamada, cambio de app),
// nada debe quedar sonando ni apagado.
function letGo() {
  current?.leave?.();
  held.clear(); drags.clear();
  pads.querySelectorAll('.on').forEach((b) => b.classList.remove('on'));
}
window.addEventListener('pagehide', letGo);
window.addEventListener('blur', letGo);
// El audio solo se puede despertar dentro de un toque; soltar el dedo cuenta, apoyarlo no.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  document.addEventListener(ev, () => audio.wake(), { capture: true, passive: true });
}

// no hacer zoom ni menús mientras se toca
for (const ev of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
window.addEventListener('keydown', (e) => {
  if (e.repeat || !current || !audio.ctx) return;
  if (e.code === 'Space') current.hit(current.defaultZone, { strength: 0.9 });
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    const i = instruments.indexOf(current) + (e.code === 'ArrowRight' ? 1 : -1);
    select(instruments[(i + instruments.length) % instruments.length].id);
  }
});

// ---------- sacudir ----------
const shaker = new ShakeDetector();
app.shaker = shaker;
function onMotion(e) {
  if (!current?.shake || !audio.ctx) return;
  const pure = e.acceleration && e.acceleration.x !== null;
  const a = pure ? e.acceleration : e.accelerationIncludingGravity;
  if (!a) return;
  const ev = shaker.feed(a, e.timeStamp || performance.now(), !pure);
  if (ev) current.shake(ev);
}
async function enableMotion() {
  try {
    if (typeof DeviceMotionEvent === 'undefined') return 'sin sensor';
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const res = await DeviceMotionEvent.requestPermission(); // iPhone lo pide tras un toque
      if (res !== 'granted') return 'denegado';
    }
    window.addEventListener('devicemotion', onMotion);
    return 'ok';
  } catch { return 'error'; }
}

// ---------- arranque ----------
const go = $('#go');
const status = $('#status');
status.textContent = 'Sube el volumen del celular';
go.addEventListener('click', async () => {
  go.disabled = true;
  audio.unlock();
  const motion = enableMotion();
  status.textContent = 'Afinando…';
  try {
    await audio.loadGroups(current.sounds);
  } catch (err) {
    status.textContent = 'No se pudieron cargar los sonidos. Revisa la conexión.';
    go.disabled = false;
    return;
  }
  app.motion = await motion;
  $('#hint').textContent = hintOf(current);
  $('#start').classList.add('gone');
  keepAwake();
  // el resto se carga al fondo para que cambiar de instrumento sea inmediato
  // de a pocos, para no competir con el instrumento que ya está sonando
  const queue = [...ALL_FILES], results = [];
  const worker = async () => {
    for (let n; (n = queue.shift());) results.push(await audio.load(n).then(() => ({ status: 'fulfilled' }), () => ({ status: 'rejected' })));
  };
  app.ready = Promise.all(Array.from({ length: 6 }, worker)).then(() => results).then((r) => {
    app.failed = r.filter((x) => x.status === 'rejected').length;
    saveOffline();
    return app.failed;
  });
});
// sacudir no cuenta como toque: sin esto la pantalla se apaga a mitad del villancico
let wake = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || wake || document.hidden) return;
  try {
    wake = await navigator.wakeLock.request('screen');
    wake.addEventListener('release', () => { wake = null; });
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { letGo(); return; }
  audio.wake();
  if ($('#start').classList.contains('gone')) keepAwake();
});

let saved = null;
try { saved = localStorage.getItem('novena:instrumento'); } catch {}
select(saved || instruments[0].id, { instant: true });

window.addEventListener('resize', relayout);
window.visualViewport?.addEventListener('resize', relayout);
sideways.addEventListener?.('change', relayout);
document.fonts?.ready.then(relayout);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stage.update(dt, now / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
}

// La primera visita carga todo antes de que exista el caché: aquí se le entrega la lista
// completa para que la app abra sin conexión desde la segunda vez.
async function saveOffline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const here = location.origin;
    // la app instalada abre en './', aunque la primera visita haya sido por otra ruta
    const urls = new Set([location.href.split('#')[0].split('?')[0], new URL('./', location.href).href]);
    for (const e of performance.getEntriesByType('resource')) if (e.name.startsWith(here)) urls.add(e.name);
    for (const l of document.querySelectorAll('link[rel="manifest"], link[rel="apple-touch-icon"], link[rel="icon"]')) urls.add(l.href);
    reg.active?.postMessage({ cache: [...urls] });
  } catch {}
}

