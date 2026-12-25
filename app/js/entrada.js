// Entrada unificada: mandos, mans e, no ordenador, rato e barra espazadora.
import * as THREE from 'three';
import { funde } from './vitima.js';

const PALMA = 'middle-finger-metacarpal';

function luva(lado) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x3f86c4, roughness: 0.6 });
  const peza = (r, l, x, y, z, rx = Math.PI / 2, rz = 0) => {
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); g.add(c); return c;
  };
  peza(0.03, 0.05, 0, 0, 0.01).scale.set(1.35, 1, 0.65);
  for (let i = 0; i < 4; i++) peza(0.0095, 0.055 - Math.abs(i - 1.4) * 0.007, (i - 1.5) * 0.02, -0.004, -0.075);
  peza(0.011, 0.035, lado === 'left' ? 0.045 : -0.045, -0.004, -0.02, Math.PI / 2, lado === 'left' ? -0.7 : 0.7);
  funde(g);
  return g;
}

export class Entrada {
  constructor(renderer, escena, camara) {
    this.renderer = renderer; this.camara = camara; this.obxectos = []; this.aoSeleccionar = null;
    this.teclas = {}; this.simulada = 0; this.simMeta = 0;       // compresión co teclado
    this.punteiros = [0, 1].map(i => this.#crea(i, escena));
    this.rato = { rato: true, seguido: false, pos: new THREE.Vector3(), raio: new THREE.Raycaster(), ndc: new THREE.Vector2(9, 9), hit: null, sobre: null };
    this.#ordenador(renderer.domElement);
  }

  rexistra(malla, { activo, inicio, fin, raio = 0 }) { this.obxectos.push({ malla, activo, inicio, fin, raio }); }

  #crea(i, escena) {
    const xr = this.renderer.xr;
    const p = { ctrl: xr.getController(i), grip: xr.getControllerGrip(i), man: xr.getHand(i), fonte: null, seguido: false,
      pos: new THREE.Vector3(), raio: new THREE.Raycaster(), hit: null, sobre: null, preme: null };
    p.linha = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0025, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    p.ctrl.add(p.linha);
    p.punto = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshBasicMaterial({ color: 0x00b3a4, depthTest: false }));
    p.punto.renderOrder = 9; p.punto.visible = false;
    p.xuntas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3f86c4, roughness: 0.6 }), 25);
    p.xuntas.frustumCulled = false; p.xuntas.visible = false;
    escena.add(p.ctrl, p.grip, p.man, p.punto, p.xuntas);
    p.ctrl.addEventListener('connected', e => {
      p.fonte = e.data;
      if (!e.data.hand && !p.luva) { p.luva = luva(e.data.handedness); p.grip.add(p.luva); }
    });
    p.ctrl.addEventListener('disconnected', () => { this.#fin(p); p.fonte = null; p.seguido = false; });
    p.ctrl.addEventListener('selectstart', () => this.#inicio(p));
    p.ctrl.addEventListener('selectend', () => this.#fin(p));
    return p;
  }

  #inicio(p) {
    this.aoPremer?.(); this.#calcula(p);
    p.preme = p.sobre; p.sobre?.inicio?.(p, p.hit); this.aoSeleccionar?.(p);
  }
  #fin(p) { const o = p.preme; p.preme = null; o?.fin?.(p); this.aoSoltar?.(p); }

  #calcula(p) {
    p.hit = null; p.sobre = null;
    if (!p.rato && !p.fonte) return;
    // Tocar de preto manda sobre apuntar de lonxe.
    const c = new THREE.Vector3(); let mellor = Infinity;
    if (p.seguido) for (const o of this.obxectos) {
      if (!o.raio || !o.activo()) continue;
      const d = o.malla.getWorldPosition(c).distanceTo(p.pos);
      if (d < o.raio && d < mellor) { mellor = d; p.sobre = o; p.hit = null; }
    }
    if (p.sobre) return;
    if (p.rato) p.raio.setFromCamera(p.ndc, this.camara); else p.raio.setFromXRController(p.ctrl);
    p.raio.far = 6;
    for (const o of this.obxectos) {
      if (!o.activo()) continue;
      const h = p.raio.intersectObject(o.malla, true)[0];
      if (h && h.distance < mellor) { mellor = h.distance; p.hit = h; p.sobre = o; }
    }
  }

  // No ordenador, WASD ou frechas para moverse arredor da vítima.
  #camiña(dt) {
    const k = this.teclas, x = !!(k.KeyD || k.ArrowRight) - !!(k.KeyA || k.ArrowLeft), z = !!(k.KeyS || k.ArrowDown) - !!(k.KeyW || k.ArrowUp);
    if (!x && !z) return;
    const v = new THREE.Vector3(x, 0, z).normalize().multiplyScalar(dt * 0.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.camara.rotation.y), p = this.camara.position;
    p.x = Math.max(-3, Math.min(3, p.x + v.x)); p.z = Math.max(-3, Math.min(3, p.z + v.z));
  }

  actualiza(dt) {
    this.simulada += (this.simMeta - this.simulada) * (1 - Math.exp(-dt / 0.05));
    const enXR = this.renderer.xr.isPresenting;
    for (const p of this.punteiros) {
      const man = p.fonte?.hand, xunta = man && p.man.joints[PALMA], ref = man ? xunta : p.grip;
      p.seguido = !!(enXR && p.fonte && ref?.visible);
      if (p.seguido) ref.getWorldPosition(p.pos);
      p.xuntas.visible = !!(man && p.seguido);
      if (p.luva) p.luva.visible = !man;
      if (p.xuntas.visible) {
        let i = 0; const m = new THREE.Matrix4();
        for (const j of Object.values(p.man.joints)) if (i < 25) { const r = j.jointRadius ?? 0.008; p.xuntas.setMatrixAt(i++, m.copy(j.matrixWorld).scale(new THREE.Vector3(r, r, r))); }
        p.xuntas.count = i; p.xuntas.instanceMatrix.needsUpdate = true;
      }
      this.#calcula(p);
      p.linha.visible = enXR && !!p.hit; if (p.hit) p.linha.scale.z = p.hit.distance;
      p.punto.visible = enXR && !!p.sobre; if (p.punto.visible) p.hit ? p.punto.position.copy(p.hit.point) : p.sobre.malla.getWorldPosition(p.punto.position);
    }
    if (!enXR) { this.#camiña(dt); this.#calcula(this.rato); this.renderer.domElement.style.cursor = this.rato.sobre ? 'pointer' : 'grab'; }
    else { this.rato.sobre = null; this.rato.hit = null; }
  }

  todos() { return this.renderer.xr.isPresenting ? this.punteiros : [this.rato]; }

  #ordenador(el) {
    let arrastra = null;
    const pon = e => { const r = el.getBoundingClientRect(); this.rato.ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
    el.addEventListener('pointermove', e => {
      pon(e);
      if (arrastra) {
        this.camara.rotation.y += (e.clientX - arrastra[0]) * 0.003;
        this.camara.rotation.x = Math.max(-1.5, Math.min(0.8, this.camara.rotation.x + (e.clientY - arrastra[1]) * 0.003));
        arrastra = [e.clientX, e.clientY];
      }
    });
    el.addEventListener('pointerdown', e => {
      if (this.renderer.xr.isPresenting) return;
      pon(e); this.#inicio(this.rato); if (!this.rato.preme) arrastra = [e.clientX, e.clientY];
    });
    addEventListener('pointerup', () => { arrastra = null; if (!this.renderer.xr.isPresenting) this.#fin(this.rato); });
    const tecla = (e, v) => { if (!/INPUT/.test(e.target.tagName)) this.teclas[e.code] = v > 0; if (e.code === 'Space' && !/INPUT|BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); this.simMeta = v; } };
    addEventListener('keydown', e => tecla(e, 0.055)); addEventListener('keyup', e => tecla(e, 0));
    addEventListener('blur', () => { this.teclas = {}; this.simMeta = 0; });
  }
}
