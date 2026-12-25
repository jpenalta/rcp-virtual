// Vítima procedural. Eixes locais: Y arriba, cabeza cara a -Z, pés cara a +Z.
// A súa dereita é -X, que é tamén onde se axeonlla o reanimador. Orixe: baixo o centro do peito.
import * as THREE from 'three';

export const PEITO = new THREE.Vector3(0, 0.22, 0);
export const FRONTE = new THREE.Vector3(0, 0.2, -0.43);
export const BOCA = new THREE.Vector3(0, 0.215, -0.32);
export const OMBROS = [new THREE.Vector3(-0.19, 0.15, -0.19), new THREE.Vector3(0.19, 0.15, -0.19)];
// Dereita: baixo a clavícula. Esquerda: baixo a axila, na liña medioaxilar.
export const PARCHES = [new THREE.Vector3(-0.085, 0.2, -0.125), new THREE.Vector3(0.166, 0.14, 0.04)];

// z, medio ancho, altura superior, altura inferior
const TORSO = [
  [-0.255, 0.055, 0.135, 0.05], [-0.225, 0.13, 0.155, 0.03], [-0.19, 0.18, 0.178, 0.015], [-0.13, 0.193, 0.203, 0],
  [-0.05, 0.19, 0.218, 0], [0.03, 0.182, 0.22, 0], [0.12, 0.166, 0.206, 0], [0.22, 0.155, 0.19, 0.012],
  [0.32, 0.162, 0.186, 0.006], [0.42, 0.172, 0.18, 0], [0.49, 0.165, 0.165, 0], [0.54, 0.12, 0.13, 0.02],
];

function interpola(tab, z) {
  let i = 1; while (i < tab.length - 1 && tab[i][0] < z) i++;
  const a = tab[i - 1], b = tab[i], u = (z - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u);
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * s);
}

// Superficie pechada a partir de seccións superelípticas ao longo de Z.
function corpo(tab, z0, z1, nz, na, grosor = 0) {
  const pos = [], idx = [], e = 2 / 2.4;
  for (let i = 0; i <= nz; i++) {
    const z = z0 + (z1 - z0) * i / nz, [w, top, bot] = interpola(tab, z);
    const cy = (top + bot) / 2, h = (top - bot) / 2;
    for (let j = 0; j <= na; j++) {
      const a = j / na * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(Math.sign(c) * Math.abs(c) ** e * (w + grosor), cy + Math.sign(s) * Math.abs(s) ** e * (h + grosor), z);
    }
  }
  const n = na + 1;
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) {
    const a = i * n + j, b = a + n;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  for (const [i, inv] of [[0, 1], [nz, 0]]) {
    const c = pos.length / 3, [, t, b] = interpola(tab, i ? z1 : z0);
    pos.push(0, (t + b) / 2, i ? z1 : z0);
    for (let j = 0; j < na; j++) { const a = i * n + j; inv ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Membro: cadea de segmentos troncocónicos con esferas nas unións.
function membro(grupo, mat, puntos) {
  for (let i = 0; i < puntos.length; i++) {
    const [x, y, z, r] = puntos[i];
    const bola = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    bola.position.set(x, y, z); grupo.add(bola);
    if (!i) continue;
    const [x0, y0, z0, r0] = puntos[i - 1];
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x, y, z), d = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r0, d.length(), 14, 1, true), mat);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    grupo.add(m);
  }
}

// Xunta nunha soa malla as pezas fixas que comparten material: menos chamadas de debuxo.
export function funde(grupo, exclúe = []) {
  const porMat = new Map();
  for (const m of [...grupo.children]) {
    if (!m.isMesh || exclúe.includes(m) || m.material.visible === false) continue;
    if (!porMat.has(m.material)) porMat.set(m.material, []);
    porMat.get(m.material).push(m);
  }
  for (const [mat, ms] of porMat) {
    if (ms.length < 2) continue;
    const pos = [], nor = [], idx = [];
    for (const m of ms) {
      m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), n = pos.length / 3;
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (const i of g.index.array) idx.push(n + i);
      grupo.remove(m);
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    grupo.add(new THREE.Mesh(g, mat));
  }
}

const suave = (a, v, k) => a + (v - a) * k;

export class Vitima extends THREE.Group {
  constructor() {
    super();
    const M = (color, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough });
    this.pel = M(0xc9a088); this.beizos = M(0x8d6a78);
    const camisa = M(0x2f6f8f, 0.95), pant = M(0x2b3038, 0.95), zapato = M(0xe8e4dc), pelo = M(0x2a1d16, 1);

    this.torso = new THREE.Mesh(corpo(TORSO, -0.255, 0.54, 44, 40), this.pel);
    this.camisa = new THREE.Mesh(corpo(TORSO, -0.235, 0.46, 40, 40, 0.007), camisa);
    this.torso.visible = false;
    const cadeira = new THREE.Mesh(corpo(TORSO, 0.36, 0.54, 10, 28, 0.009), pant);
    this.add(this.torso, this.camisa, cadeira);
    for (const m of [this.torso, this.camisa]) m.userData.base = m.geometry.attributes.position.array.slice();

    // Cabeza: xira arredor da caluga para a manobra fronte-queixo.
    const c = this.cabeza = new THREE.Group(); c.position.set(0, 0.075, -0.3); this.add(c);
    const g = new THREE.SphereGeometry(1, 32, 24), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const queixo = Math.max(0, z);                        // +Z é o queixo
      x *= 0.078 * (1 - 0.3 * queixo ** 1.5); z *= 0.118;
      y *= y > 0 ? 0.092 * (1 - 0.1 * queixo) : 0.098 * (1 - 0.35 * queixo);
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const peza = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, pai = c) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); pai.add(m); return m;
    };
    const esf = new THREE.SphereGeometry(1, 16, 12);
    peza(g, this.pel, 0, 0.04, -0.08);
    peza(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), pelo, 0, 0.036, -0.09, 0.086, 0.118, 0.104).rotation.x = -2.05;
    peza(esf, this.pel, 0, 0.13, -0.07, 0.012, 0.018, 0.022);          // nariz
    peza(esf, this.pel, 0, 0.138, -0.058, 0.017, 0.012, 0.011);
    for (const s of [-1, 1]) {
      peza(esf, this.pel, s * 0.03, 0.117, -0.1, 0.016, 0.01, 0.01);     // pálpebras pechadas
      peza(esf, pelo, s * 0.03, 0.1245, -0.0955, 0.013, 0.0022, 0.002);
      peza(esf, pelo, s * 0.031, 0.121, -0.122, 0.018, 0.005, 0.004);    // cellas
      peza(esf, this.pel, s * 0.079, 0.035, -0.08, 0.009, 0.02, 0.028);  // orellas
    }
    this.boca = peza(esf, M(0x2c1216), 0, 0.1215, -0.026, 0.02, 0.006, 0.004);
    peza(esf, this.beizos, 0, 0.1225, -0.033, 0.023, 0.007, 0.005);
    this.beizoInf = peza(esf, this.beizos, 0, 0.119, -0.021, 0.02, 0.007, 0.005);
    membro(this, this.pel, [[0, 0.085, -0.31, 0.055], [0, 0.09, -0.2, 0.062]]);

    // Máscara de bolso para ventilar
    const mg = this.mascara = new THREE.Group(); c.add(mg); mg.position.set(0, 0.125, -0.045); mg.visible = false;
    peza(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xbfe6f2, transparent: true, opacity: 0.45, roughness: 0.2 }), 0, 0, 0, 0.042, 0.032, 0.052, mg);
    peza(new THREE.CylinderGeometry(0.011, 0.011, 0.035, 14), M(0xf4f4f4, 0.4), 0, 0.045, 0, 1, 1, 1, mg);

    // Brazos algo separados do corpo, para deixar libre o costado
    for (const s of [-1, 1]) {
      membro(this, camisa, [[s * 0.185, 0.12, -0.18, 0.058], [s * 0.25, 0.085, -0.03, 0.052]]);
      membro(this, this.pel, [[s * 0.25, 0.08, -0.03, 0.043], [s * 0.315, 0.05, 0.13, 0.038], [s * 0.36, 0.04, 0.35, 0.027]]);
      peza(esf, this.pel, s * 0.372, 0.03, 0.42, 0.04, 0.02, 0.055, this);
      for (let d = 0; d < 4; d++)
        membro(this, this.pel, [[s * 0.372 + (d - 1.5) * 0.019, 0.028, 0.46, 0.0095], [s * 0.376 + (d - 1.5) * 0.022, 0.018, 0.525 - Math.abs(d - 1.4) * 0.01, 0.008]]);
      membro(this, pant, [[s * 0.09, 0.1, 0.48, 0.085], [s * 0.125, 0.085, 0.88, 0.06], [s * 0.155, 0.065, 1.26, 0.047]]);
      peza(esf, zapato, s * 0.17, 0.095, 1.33, 0.045, 0.115, 0.05, this).rotation.z = -s * 0.25;
    }

    // Zonas invisibles para seleccionar
    const inv = new THREE.MeshBasicMaterial({ visible: false });
    this.zonaCabeza = peza(esf, inv, 0, 0.11, -0.38, 0.12, 0.13, 0.15, this);
    this.zonaOmbros = OMBROS.map(o => peza(esf, inv, o.x, o.y, o.z, 0.085, 0.085, 0.085, this));

    funde(this, [this.torso, this.camisa]); funde(c, [this.boca, this.beizoInf]);
    this.reinicia();
  }

  reinicia() {
    this.compresion = 0; this.aire = 0; this.inclinacion = 0; this.metaInclinacion = 0;
    this.abalo = 0; this.salto = 0; this.boqueo = 0; this.respira = false; this.t = 0; this._previo = null;
    this.descobre(false); this.mascara.visible = false;
    this.pel.color.set(0xc9a088); this.beizos.color.set(0x8d6a78);
  }

  descobre(si) { this.torso.visible = si; this.camisa.visible = !si; this._previo = null; }
  recupera() { this.respira = true; this.pel.color.set(0xd9a88c); this.beizos.color.set(0xb56a66); }

  actualiza(dt) {
    this.t += dt;
    this.inclinacion = suave(this.inclinacion, this.metaInclinacion, Math.min(1, dt * 5));
    this.abalo = Math.max(0, this.abalo - dt); this.salto = Math.max(0, this.salto - dt * 4); this.boqueo = Math.max(0, this.boqueo - dt);
    const b = Math.sin(Math.min(1, this.boqueo / 0.8) * Math.PI);
    this.cabeza.rotation.x = -0.35 * this.inclinacion - 0.08 * b;
    this.cabeza.rotation.z = this.abalo ? Math.sin(this.t * 22) * 0.1 * this.abalo : 0;
    const aberta = 0.3 + 0.7 * this.inclinacion + b;
    this.boca.scale.z = 0.004 * (1 + aberta); this.beizoInf.position.z = -0.025 + 0.004 * aberta;

    const aire = this.respira ? 0.5 + 0.5 * Math.sin(this.t * 1.6) : Math.max(this.aire, b * 0.25);
    const estado = `${this.compresion.toFixed(4)}|${aire.toFixed(2)}|${this.salto.toFixed(2)}`;
    if (estado === this._previo) return;
    this._previo = estado;
    const m = this.torso.visible ? this.torso : this.camisa, base = m.userData.base, a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], alto = Math.max(0, Math.min(1, (y - 0.04) / 0.15));
      const preme = Math.exp(-(x * x) / 0.016 - (z * z) / 0.014), infla = Math.exp(-(x * x) / 0.05 - (z * z) / 0.035);
      a.array[i * 3 + 1] = y + alto * (-Math.min(this.compresion, 0.08) * preme + (aire * 0.02 + this.salto * 0.035) * infla);
    }
    a.needsUpdate = true; m.geometry.computeVertexNormals();
  }
}
