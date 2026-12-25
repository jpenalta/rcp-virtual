// Paneis debuxados en canvas: un só plano por panel, con botóns detectados pola coordenada UV.
import * as THREE from 'three';
import { OBX } from './config.js';

const COR = { fondo: '#fbf9f4', tinta: '#16242d', suave: '#52626c', azul: '#25506b', laranxa: '#c7431f', verde: '#0b7a43', liña: '#d8d5cc' };
const FONTE = '"DejaVu Sans", Roboto, "Noto Sans", sans-serif';

function lenzo(w, h, ancho) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * h / w), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return { g: c.getContext('2d'), tex, mesh, w, h };
}

function parrafo(g, texto, x, y, ancho, alto) {
  for (const p of texto.split('\n')) {
    let l = '';
    for (const pal of p.split(' ')) {
      if (l && g.measureText(l + ' ' + pal).width > ancho) { g.fillText(l, x, y); y += alto; l = pal; } else l = l ? l + ' ' + pal : pal;
    }
    g.fillText(l, x, y); y += alto;
  }
  return y;
}

export class Panel {
  constructor() {
    Object.assign(this, lenzo(1280, 800, 1.3));
    this.botons = []; this.sobre = -1; this.estado = {};
  }
  // estado: { titulo, texto, aviso, cor, botons:[{t, fn, sel, fila}], resultado }
  pon(estado) {
    const clave = JSON.stringify(estado);
    this.fns = (estado.botons ?? []).map(b => b.fn);
    if (clave === this.clave) return;
    this.clave = clave; this.estado = estado; this.sobre = -1; this.#debuxa();
  }
  enUV(uv) {
    const x = uv.x * this.w, y = (1 - uv.y) * this.h;
    return this.botons.findIndex(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  }
  apunta(i) { if (i !== this.sobre) { this.sobre = i; this.#debuxa(); } }
  preme(i) { this.fns[i]?.(); }

  #debuxa() {
    const { g, w, h, estado: e } = this;
    g.clearRect(0, 0, w, h); g.fillStyle = COR.fondo; g.beginPath(); g.roundRect(0, 0, w, h, 28); g.fill();
    g.fillStyle = e.cor === 'alerta' ? COR.laranxa : COR.azul; g.beginPath(); g.roundRect(0, 0, w, 118, [28, 28, 0, 0]); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `bold 52px ${FONTE}`; g.fillText(e.titulo ?? '', 48, 78);
    if (e.resultado) this.#resultado(e.resultado);
    else {
      g.fillStyle = COR.tinta; g.font = `40px ${FONTE}`;
      const y = parrafo(g, e.texto ?? '', 48, 190, w - 96, 56);
      if (e.aviso) { g.fillStyle = COR.laranxa; g.font = `bold 38px ${FONTE}`; parrafo(g, e.aviso, 48, y + 24, w - 96, 50); }
    }
    this.botons = [];
    const filas = {}; (e.botons ?? []).forEach((b, i) => (filas[b.fila ?? 9] ??= []).push([b, i]));
    const claves = Object.keys(filas);
    claves.forEach((k, f) => {
      const y = h - 108 * (claves.length - f) - 10, n = filas[k].length, bw = (w - 96 - 24 * (n - 1)) / n;
      filas[k].forEach(([b, i], j) => {
        const r = { x: 48 + j * (bw + 24), y, w: bw, h: 88 }; this.botons[i] = r;
        const cheo = b.sel || b.pri || i === this.sobre;
        g.fillStyle = cheo ? (i === this.sobre ? COR.verde : b.pri ? COR.laranxa : COR.azul) : '#e9e5da'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 16); g.fill();
        g.fillStyle = cheo ? '#fff' : COR.tinta; g.font = `bold 34px ${FONTE}`; g.textAlign = 'center'; g.fillText(b.t, r.x + r.w / 2, r.y + 56, r.w - 20); g.textAlign = 'left';
      });
    });
    this.tex.needsUpdate = true;
  }

  #resultado(r) {
    const { g, w } = this;
    g.fillStyle = r.total >= 70 ? COR.verde : COR.laranxa; g.font = `bold 120px ${FONTE}`; g.fillText(r.total, 48, 250);
    const x0 = 48 + g.measureText(String(r.total)).width; g.fillStyle = COR.suave; g.font = `36px ${FONTE}`; g.fillText('/ 100', x0 + 14, 250);
    g.font = `27px ${FONTE}`; parrafo(g, r.erros.length ? 'Atención: ' + r.erros.join(' ') : 'Sen erros críticos.', 400, 175, w - 448, 36);
    const n = Math.ceil(r.criterios.length / 2);
    r.criterios.forEach((c, i) => {
      const x = i < n ? 48 : 664, y = 318 + (i % n) * 46;
      g.fillStyle = c.ok ? COR.verde : COR.laranxa; g.font = `bold 28px ${FONTE}`; g.fillText(c.ok ? '✓' : '✗', x, y);
      g.fillStyle = COR.tinta; g.font = `23px ${FONTE}`; g.fillText(c.nome, x + 36, y, 460);
      g.fillStyle = COR.suave; g.textAlign = 'right'; g.fillText(`${Math.round(c.puntos)}/${c.max}`, x + 566, y); g.textAlign = 'left';
    });
  }
}

// Medidor: escala fixa en canvas e agulla como malla, para movela a 72 Hz sen repintar.
export class Medidor {
  constructor() {
    Object.assign(this, lenzo(640, 400, 0.48));
    this.agulla = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.007), new THREE.MeshBasicMaterial({ color: 0x16242d }));
    this.agulla.position.set(-0.186, 0, 0.002); this.mesh.add(this.agulla); this.pon({});
  }
  #y(prof) { return 50 + Math.min(prof, 0.08) / 0.08 * 300; }       // 0–8 cm
  move(prof) { this.agulla.position.y = (200 - this.#y(prof)) / 400 * 0.3; }
  pon({ conta = 0, ritmo = null, prof = null, consello = '' }) {
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h); g.fillStyle = COR.fondo; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill();
    g.fillStyle = '#e4dfd2'; g.fillRect(40, 50, 65, 300);
    g.fillStyle = '#2fae6c'; g.fillRect(40, this.#y(OBX.profMin), 65, this.#y(OBX.profMax) - this.#y(OBX.profMin));
    g.fillStyle = COR.suave; g.font = `22px ${FONTE}`; g.textAlign = 'left';
    for (const cm of [0, 5, 6, 8]) g.fillText(cm + (cm === 8 ? ' cm' : ''), 114, this.#y(cm / 100) + 8);
    const dato = (t, v, x, y, ok) => {
      g.fillStyle = COR.suave; g.font = `24px ${FONTE}`; g.fillText(t, x, y);
      g.fillStyle = v === null ? COR.liña : ok ? COR.verde : COR.laranxa; g.font = `bold 66px ${FONTE}`; g.fillText(v ?? '–', x, y + 66);
    };
    dato('Compresións', String(conta), 215, 64, conta <= OBX.compresions);
    dato('Ritmo / min', ritmo === null ? null : String(Math.round(ritmo)), 430, 64, ritmo >= OBX.ritmoMin && ritmo <= OBX.ritmoMax);
    dato('Profundidade', prof === null ? null : (prof * 100).toFixed(1).replace('.', ',') + ' cm', 215, 182, prof >= OBX.profMin - OBX.tolProf && prof <= OBX.profMax + OBX.tolProf);
    g.fillStyle = COR.tinta; g.font = `bold 30px ${FONTE}`; parrafo(g, consello, 215, 315, w - 240, 38);
    this.tex.needsUpdate = true;
  }
}
