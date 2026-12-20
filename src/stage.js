// Escenario 3D compartido: luz de estudio cálida, sombras suaves y cámara que encuadra sola.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { zoneOf } from './parts.js';

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.85;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

    // luz principal cálida, desde arriba a la izquierda
    const key = this.key = new THREE.DirectionalLight('#fff0d6', 2.6);
    key.position.set(-3.5, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -4; key.shadow.camera.right = 4;
    key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
    key.shadow.camera.near = 1; key.shadow.camera.far = 24;
    key.shadow.radius = 7;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    // contraluces de color: ámbar y violeta, muy sutiles
    const rimA = new THREE.DirectionalLight('#ff7a5c', 1.4); rimA.position.set(5, 2.5, -4);
    const rimB = new THREE.DirectionalLight('#9a86ff', 1.0); rimB.position.set(-5, 1.5, -4);
    const fill = new THREE.HemisphereLight('#fff6e6', '#2a1a12', 0.35);
    this.scene.add(key, rimA, rimB, fill);

    // piso invisible que solo recibe la sombra
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.42 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    this.holder = new THREE.Group();
    this.scene.add(this.holder);

    this.ripples = [];
    this.ray = new THREE.Raycaster();
    this.current = null;
    this.fit = { radius: 1.5, center: new THREE.Vector3() };
    this.margin = { top: 0.16, bottom: 0.2, left: 0, right: 0 };
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // un instrumento que se acomoda a la pantalla (la flauta) cambia de postura y de medida
    if (this.current?.layout) {
      this.current.layout(this.camera.aspect);
      this.measure(this.current);
    }
    this.frame();
  }

  /** Pone un instrumento en escena y lo encuadra. */
  show(instrument) {
    this.holder.clear();
    this.current = instrument;
    this.holder.add(instrument.group);
    instrument.layout?.(this.camera.aspect);
    this.measure(instrument);
    this.frame();
  }

  measure(instrument) {
    instrument.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(instrument.group);
    // `view` deja encuadrar solo una parte: la flauta llena la pantalla con sus huecos
    const seen = instrument.view?.() || box;
    const sphere = seen.getBoundingSphere(new THREE.Sphere());
    this.fit = {
      box,
      center: sphere.center.clone(),
      radius: instrument.radius || sphere.radius,
      size: seen.getSize(new THREE.Vector3()),
    };
    this.floor.position.y = box.min.y - 0.02;
  }

  frame() {
    const { fit, camera } = this;
    if (!fit.size) return;
    // el instrumento debe caber en el área libre entre el título y el carrusel
    const m = this.margin, left = m.left || 0, right = m.right || 0;
    const usableV = 1 - m.top - m.bottom, usableH = 1 - left - right;
    const pad = this.current?.pad;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const tanV = Math.tan(vfov / 2);
    const tanH = tanV * camera.aspect;
    const halfH = fit.size.y / 2 * (pad ?? 1.12), halfW = Math.max(fit.size.x, fit.size.z * 0.7) / 2 * (pad ?? 1.14);
    const dist = Math.max(halfH / (tanV * usableV), halfW / (tanH * usableH)) + fit.size.z / 2;
    const elev = THREE.MathUtils.degToRad(this.current?.elevation ?? 16);
    const shift = (m.bottom - m.top) * dist * tanV; // sube el centro para dejar sitio al carrusel
    const target = fit.center.clone();
    target.y -= shift;
    target.x += (right - left) * dist * tanH;
    camera.position.set(target.x, target.y + Math.sin(elev) * dist, target.z + Math.cos(elev) * dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true); // `project` se usa antes del siguiente cuadro
    this.key.target.position.copy(fit.center);
    this.key.target.updateMatrixWorld();
  }

  /** Qué zona del instrumento quedó bajo el dedo. */
  pick(clientX, clientY) {
    if (!this.current) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObject(this.current.group, true);
    for (const h of hits) {
      const zone = zoneOf(h.object);
      if (zone) {
        const normal = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
        this.lastPick = { point: h.point, normal };
        return { zone, point: h.point, object: h.object, normal };
      }
    }
    return null;
  }

  /** Posición en pantalla de un punto del mundo (para pruebas y ayudas). */
  project(v) {
    const p = v.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + (p.x + 1) / 2 * rect.width, y: rect.top + (1 - p.y) / 2 * rect.height };
  }

  /** Onda de luz donde cae el golpe. */
  ripple(point, color = '#fff2cc', size = 0.5) {
    const geo = new THREE.RingGeometry(0.9, 1, 64);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(point);
    // la onda se acuesta sobre la superficie golpeada
    const n = this.lastPick && this.lastPick.point === point ? this.lastPick.normal : null;
    if (n) {
      if (n.dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0) n.negate();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      m.position.addScaledVector(n, 0.012);
    } else {
      m.quaternion.copy(this.camera.quaternion);
    }
    m.renderOrder = 10;
    m.userData = { born: performance.now(), size };
    this.scene.add(m);
    this.ripples.push(m);
  }

  update(dt, t) {
    this.current?.update?.(dt, t);
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const m = this.ripples[i];
      // por reloj y no por cuadros: en un celular lento la onda igual desaparece a tiempo
      const k = (performance.now() - m.userData.born) / 420;
      const s = m.userData.size * (0.25 + 0.75 * (1 - Math.pow(1 - Math.min(k, 1), 3)));
      m.scale.setScalar(s);
      m.material.opacity = 0.7 * Math.pow(Math.max(0, 1 - k), 1.5);
      if (k >= 1) {
        this.scene.remove(m);
        m.geometry.dispose(); m.material.dispose();
        this.ripples.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Miniatura del instrumento para el carrusel. */
  thumbnail(instrument, size = 168) {
    const prev = { current: this.current, margin: this.margin, aspect: this.camera.aspect };
    const w = this.canvas.width, h = this.canvas.height, pr = this.renderer.getPixelRatio();
    this.holder.clear();
    this.holder.add(instrument.group);
    this.current = instrument;
    instrument.layout?.(null); // postura de vitrina
    this.margin = { top: 0.02, bottom: 0.02 };
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.camera.aspect = 1;
    this.measure(instrument);
    this.frame();
    this.floor.visible = false;
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.floor.visible = true;
    this.margin = prev.margin;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w / pr, h / pr, false);
    this.camera.aspect = prev.aspect;
    this.holder.clear();
    this.current = null;
    if (prev.current) this.show(prev.current);
    return url;
  }
}
