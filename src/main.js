import './style.css';
import { Stage } from './stage.js';
import { AudioEngine, ALL_FILES, outputChain } from './audio.js';
import { ShakeDetector, StrokeDetector } from './gestures.js';
import { fillSocials } from './socials.js';
import { materials } from './materials.js';
import { FACTORIES } from './instruments/index.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#stage');
const stage = new Stage(canvas);
const audio = new AudioEngine(import.meta.env.BASE_URL + 'sounds/');
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
// ayudas en pantalla que un instrumento puede encender (las notas de la flauta)
const ui = { mark() {} };
const ctx = { audio, stage, M: materials(), buzz, ui };

// ---------- fondo: noche con velas, estrellas y un círculo dorado ----------
{
  const bg = $('#bg');
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const colors = ['#e6c27a', '#ffb36b', '#8a6bff', '#e6c27a', '#c9a2ff', '#ff8f7a'];
  for (let i = 0; i < 12; i++) { // luces lejanas, desenfocadas
    const el = document.createElement('i');
    el.className = 'orb';
    const size = 30 + r() * 100;
    const y = r() < 0.5 ? r() * 28 : 66 + r() * 34; // arriba y abajo, deja limpio el centro
    el.style.cssText = `left:${r() * 100}%;top:${y}%;width:${size}px;height:${size}px;margin:-${size / 2}px;` +
      `--c:${colors[i % colors.length]};--o:${0.08 + r() * 0.16};--blur:${10 + r() * 18}px;` +
      `--d:${12 + r() * 14}s;--g:${4 + r() * 5}s;--dx:${(r() - 0.5) * 40}px;--dy:${(r() - 0.5) * 40}px;`;
    bg.appendChild(el);
  }
  for (let i = 0; i < 54; i++) { // estrellas
    const el = document.createElement('i');
    el.className = 'star';
    const size = 1 + r() * 1.8;
    el.style.cssText = `left:${r() * 100}%;top:${r() * 100}%;width:${size}px;height:${size}px;` +
      `--o:${0.25 + r() * 0.6};--g:${2.4 + r() * 5}s;animation-delay:-${r() * 6}s;`;
    bg.appendChild(el);
  }
  // círculo de constelación detrás del instrumento
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2, long = i % 6 === 0, r0 = long ? 86.5 : 89.5;
    return `<line x1="${(Math.cos(a) * r0).toFixed(2)}" y1="${(Math.sin(a) * r0).toFixed(2)}" x2="${(Math.cos(a) * 92).toFixed(2)}" y2="${(Math.sin(a) * 92).toFixed(2)}"/>`;
  }).join('');
  const gems = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return `<path transform="translate(${(Math.cos(a) * 74).toFixed(2)} ${(Math.sin(a) * 74).toFixed(2)})" d="M0 -2.6 L0.7 -0.7 L2.6 0 L0.7 0.7 L0 2.6 L-0.7 0.7 L-2.6 0 L-0.7 -0.7 Z"/>`;
  }).join('');
  $('#halo').innerHTML =
    `<svg viewBox="-100 -100 200 200"><g class="slow"><circle r="96"/><circle r="92"/>${ticks}</g>` +
    `<g class="back"><circle r="74" class="dash"/>${gems}</g><circle r="58" class="faint"/></svg>`;
}

// acceso para pruebas
let current = null;
const app = window.novena = { stage, audio, select, onMotion, outputChain, get current() { return current; }, motion: null, ready: null, failed: 0 };

// ---------- instrumentos y carrusel ----------
const instruments = FACTORIES.map((f) => f(ctx));
app.instruments = instruments;
const rail = $('#rail');
const marksEl = $('#marks');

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

// al final del carrusel, las redes del autor
const sheet = $('#sheet');
fillSocials($('#socials'));
fillSocials($('#sheet-socials'), { handles: true });
{
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'more';
  b.innerHTML = '<div class="thumb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l1.7 5.3 5.3 1.7-5.3 1.7L12 17.2l-1.7-5.3L5 10.2l5.3-1.7z"/><path d="M18.6 15.4l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/></svg></div><span>Sígueme</span>';
  b.setAttribute('aria-haspopup', 'dialog');
  b.addEventListener('click', () => {
    letGo();
    document.body.classList.remove('menu'); // en la flauta, el carrusel no debe quedar abierto detrás
    sheet.hidden = false;
    $('#sheet-close').focus();
  });
  rail.appendChild(b);
  sheet.close = () => { if (sheet.hidden) return; sheet.hidden = true; if (!document.body.classList.contains('full')) b.focus(); };
}
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.id === 'sheet-close') sheet.close(); });
rail.inert = true; // detrás de la portada no se puede abrir nada con el teclado

function select(id, { instant = false } = {}) {
  const inst = instruments.find((i) => i.id === id) || instruments[0];
  if (inst === current) return;
  current?.leave?.();
  current = inst;
  for (const i of instruments) i.button.setAttribute('aria-pressed', String(i === inst));
  touches.clear();
  inst.button.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', inline: sideways.matches ? 'nearest' : 'center', block: sideways.matches ? 'center' : 'nearest' });
  // la flauta se toca a pantalla completa: el título y el carrusel se guardan
  document.body.classList.toggle('full', !!inst.full);
  document.body.classList.remove('menu');
  stage.margin = marginFor(inst);
  stage.show(inst);
  relayout();
  const top = $('#top');
  top.classList.add('swap');
  setTimeout(() => {
    $('#name').textContent = inst.name;
    $('#hint').textContent = hintOf(inst);
    motionUi();
    top.classList.remove('swap');
  }, instant ? 0 : 160);
  if (audio.ctx) audio.loadGroups(inst.sounds).catch(() => {});
  try { localStorage.setItem('novena:instrumento', inst.id); } catch {}
}

// Celular acostado: el carrusel pasa al costado y el título se compacta.
const sideways = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
function marginFor(inst) {
  // Se mide el espacio libre real entre el título y el carrusel: cada celular tiene otra
  // altura y otros bordes seguros.
  const H = canvas.clientHeight || window.innerHeight, W = canvas.clientWidth || window.innerWidth;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  if (inst.full) {
    const cs = getComputedStyle($('#safe')), px = (k) => parseFloat(cs[k]) || 0;
    return {
      top: (px('paddingTop') + 8) / H, bottom: (px('paddingBottom') + 8) / H,
      left: (px('paddingLeft') + 6) / W, right: (px('paddingRight') + 6) / W,
    };
  }
  const top = clamp($('#top').getBoundingClientRect().bottom / H + 0.02, 0.1, 0.36);
  let bottom = 0.05;
  if (!sideways.matches) bottom = (H - rail.getBoundingClientRect().top) / H + 0.045;
  return { top, bottom: clamp(bottom, 0.05, 0.5), left: 0, right: 0 };
}
function relayout() {
  if (current) stage.margin = marginFor(current);
  stage.resize();
  placeMarks();
}

// Nombres de las notas junto a los huecos de la flauta.
function placeMarks() {
  const list = current?.marks?.() ?? [];
  marksEl.hidden = !list.length;
  while (marksEl.children.length > list.length) marksEl.lastChild.remove();
  list.forEach((m, i) => {
    const el = marksEl.children[i] || marksEl.appendChild(document.createElement('span'));
    el.innerHTML = `${m.label}${m.sub ? `<small>${m.sub}</small>` : ''}`;
    el.style.left = `${m.x}px`;
    el.style.top = `${m.y}px`;
  });
}
ui.mark = (i) => [...marksEl.children].forEach((el, k) => el.classList.toggle('on', k === i));
$('#back').addEventListener('click', () => document.body.classList.toggle('menu'));

function hintOf(inst) {
  return (app.motion && app.motion !== 'ok' && inst.hintTouch) || inst.hint;
}

// ---------- toques ----------
const drags = new Map();
const held = new Map();
const touches = new Set(); // dedos sobre un instrumento que sigue cada dedo (la flauta)
canvas.addEventListener('pointerdown', (e) => {
  if (!current || !audio.ctx) return;
  e.preventDefault();
  lastTouch = performance.now();
  document.body.classList.remove('menu');
  if (current.touchDown) {
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    touches.add(e.pointerId);
    current.touchDown(e.pointerId, e.clientX, e.clientY);
    return;
  }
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
  // el sacudón de un toque firme puede llegar antes que el toque: si ya sonó, no suena otra vez
  // si el dedo cayó donde ya sonó, no suena otra vez; si cayó en otra parte, manda el dedo
  const jolted = current.shakeMode === 'golpe' && performance.now() - lastStroke < 90;
  if (!jolted || !(info.missed || info.zone === strokeZone)) {
    if (jolted) audio.cancelSince(strokeMark);
    current.hit(info.zone, info);
  }
  // ese sacudón ya quedó emparejado con este dedo: otro dedo enseguida es otro golpe
  if (jolted) { lastStroke = -1e9; striker.forget(); }
  held.set(e.pointerId, info.zone);
  if (current.dragMove) drags.set(e.pointerId, true);
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) { current?.touchMove?.(e.pointerId, e.clientX, e.clientY); return; }
  if (!drags.has(e.pointerId) || !current?.dragMove) return;
  // en celulares llegan varias muestras por cuadro: se usan todas
  const got = e.getCoalescedEvents?.() ?? [];
  const list = got.length ? got : [e];
  list.forEach((c, i) => current.dragMove({ x: c.clientX, y: c.clientY, t: c.timeStamp || e.timeStamp, last: i === list.length - 1 }));
});
const endDrag = (e) => {
  if (touches.delete(e.pointerId)) current?.touchUp?.(e.pointerId);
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
  held.clear(); drags.clear(); touches.clear();
}
window.addEventListener('pagehide', letGo);
window.addEventListener('blur', letGo);
// El audio solo se puede despertar dentro de un toque; soltar el dedo cuenta, apoyarlo no.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  document.addEventListener(ev, () => audio.wake(), { capture: true, passive: true });
}
// cualquier toque sacude el celular, también en un botón o en el carrusel
document.addEventListener('pointerdown', (e) => {
  lastTouch = performance.now();
  // el sacudón de un toque en un botón alcanzó a sonar como golpe: se retira
  if (e.target !== canvas && lastTouch - lastStroke < 90) { audio.cancelSince(strokeMark); lastStroke = -1e9; striker.forget(); }
}, { capture: true, passive: true });

// no hacer zoom ni menús mientras se toca
for (const ev of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
window.addEventListener('keydown', (e) => {
  if (!sheet.hidden) { if (e.code === 'Escape') sheet.close(); return; }
  if (e.repeat || !current || !audio.ctx) return;
  if (e.code === 'Space') current.hit(current.defaultZone, { strength: 0.9 });
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    const i = instruments.indexOf(current) + (e.code === 'ArrowRight' ? 1 : -1);
    select(instruments[(i + instruments.length) % instruments.length].id);
  }
});

// ---------- sacudir ----------
const shaker = new ShakeDetector();
const striker = new StrokeDetector(); // tambores: un golpe al aire
app.shaker = shaker;
app.striker = striker;
let lastTouch = -1e9, lastStroke = -1e9, strokeZone = null, strokeMark = 0, strokeFor = null;
function onMotion(e) {
  if (!audio.ctx) return;
  const pure = e.acceleration && e.acceleration.x !== null;
  const a = pure ? e.acceleration : e.accelerationIncludingGravity;
  if (!a) return;
  // los dos detectores reciben todo, para que ninguno arranque con datos viejos al cambiar de instrumento
  const t = e.timeStamp || performance.now();
  if (strokeFor !== current) { // cada instrumento arranca sin el lado ni la fuerza del anterior
    strokeFor = current;
    striker.bothWays = !!current?.strokeBothWays;
    striker.reset();
  }
  const soft = shaker.feed(a, t, !pure), hard = striker.feed(a, t, !pure, pure ? e.accelerationIncludingGravity : null);
  if (!current?.shake) return;
  if (current.shakeMode === 'golpe') {
    // un toque firme en la pantalla sacude el celular: ese sacudón no es otro golpe
    if (hard && performance.now() - lastTouch > 160) {
      lastStroke = performance.now();
      strokeMark = audio.mark();
      strokeZone = current.shake(hard) ?? null; // qué parte sonó, por si llega el dedo enseguida
    } else if (hard) striker.forget(); // el sacudón de un toque no fija el lado ni la fuerza
  } else if (soft) current.shake(soft);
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
// Si el celular no dio el permiso al entrar, se puede volver a pedir desde el instrumento.
const motionBtn = $('#motion');
function motionUi() {
  const need = !!current?.shake && !!app.motion && app.motion !== 'ok' && app.motion !== 'sin sensor';
  if (motionBtn.hidden === need) { motionBtn.hidden = !need; relayout(); }
}
motionBtn.addEventListener('click', async () => {
  app.motion = await enableMotion();
  $('#hint').textContent = app.motion === 'ok' ? current.hint
    : 'El celular no dio permiso de movimiento. Cierra la app del todo y vuelve a entrar para que lo pida otra vez.';
  motionUi();
  relayout(); // el texto largo cambia el alto del título
});

// ---------- arranque ----------
const go = $('#go');
const status = $('#status');
status.textContent = 'Sube el volumen del celular';
$('#build').textContent = `Versión ${__BUILD__}`;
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
  motionUi();
  $('#start').classList.add('gone');
  rail.inert = false;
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
  if (document.hidden) { letGo(); striker.reset(); return; }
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

