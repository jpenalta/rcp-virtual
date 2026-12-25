// Pavillón, obxectos do caso e marcadores.
import * as THREE from 'three';
import { Vitima } from './vitima.js';

const M = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const caixa = (w, h, d, mat, x, y, z, pai) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); pai.add(m); return m;
};

export function textura(w, h, pinta) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function pavillon(escena) {
  const chan = textura(1024, 1024, (g, w, h) => {
    g.fillStyle = '#b98a57'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 3) * -70; x < w; x += 210) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '70,35,10' : '255,225,170'},${Math.random() * 0.13})`; g.fillRect(x, y, 209, 15);
    }
    g.strokeStyle = '#f3efe4'; g.lineWidth = 6;
    g.strokeRect(60, 60, w - 120, h - 120); g.beginPath(); g.moveTo(60, h / 2); g.lineTo(w - 60, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 120, 0, 7); g.stroke();
  });
  const solo = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), M(0xffffff, 0.55, { map: chan }));
  solo.rotation.x = -Math.PI / 2; escena.add(solo);

  const parede = textura(1024, 320, (g, w, h) => {
    g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#25506b'; g.fillRect(0, h * 0.68, w, h);
    g.fillStyle = '#d9512c'; g.fillRect(0, h * 0.655, w, 8);
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 163, d = g.createLinearGradient(0, 20, 0, 90); d.addColorStop(0, '#a9d3e8'); d.addColorStop(1, '#eaf5f7');
      g.fillStyle = d; g.fillRect(x, 22, 130, 70); g.strokeStyle = '#7c8890'; g.lineWidth = 4; g.strokeRect(x, 22, 130, 70);
      g.beginPath(); g.moveTo(x + 65, 22); g.lineTo(x + 65, 92); g.stroke();
    }
  });
  const mp = new THREE.MeshBasicMaterial({ map: parede });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), mp), a = i * Math.PI / 2;
    m.position.set(-Math.sin(a) * 8, 2.5, -Math.cos(a) * 8); m.rotation.y = a; escena.add(m);
  }
  const teito = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0xcfd4d3 }));
  teito.rotation.x = Math.PI / 2; teito.position.y = 5; escena.add(teito);

  const madeira = M(0xc99a5b), ferro = M(0x3b444b);
  for (const x of [-4.5, 0, 4.5]) {
    caixa(3, 0.06, 0.35, madeira, x, 0.45, -7.4, escena);
    for (const s of [-1.3, 1.3]) caixa(0.06, 0.45, 0.3, ferro, x + s, 0.22, -7.4, escena);
  }
  // Panca de baloncesto
  caixa(1.8, 1.1, 0.05, M(0xf7f7f2), 0, 3.4, -7.5, escena);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.015, 8, 28), M(0xd9512c));
  aro.rotation.x = Math.PI / 2; aro.position.set(0, 3.05, -7.15); escena.add(aro);

  escena.add(new THREE.HemisphereLight(0xf2f7ff, 0x9a7a55, 2.1));
  const sol = new THREE.DirectionalLight(0xfff2dd, 1.9); sol.position.set(-2.5, 5, 1.5); escena.add(sol);
}

function sombra(w, d, x, z, pai) {
  const t = textura(128, 128, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 4, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.004, z); pai.add(m); return m;
}

// Etiqueta lexible desde o lado do reanimador (que mira cara a +X).
function etiqueta(w, h, pinta, x, y, z, pai) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(256, Math.round(256 * h / w), pinta) }));
  m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ'); m.position.set(x, y, z); pai.add(m); return m;
}

export function creaMundo(escena) {
  escena.background = new THREE.Color(0xcfd4d3);
  pavillon(escena);
  // «posto» sitúa o caso na sala; «alto» levanta a vítima se está nunha mesa.
  const posto = new THREE.Group(), alto = new THREE.Group(); escena.add(posto); posto.add(alto);
  const vitima = new Vitima(); alto.add(vitima);
  sombra(1.0, 1.1, 0, 0.05, alto); sombra(0.8, 1.3, 0, 0.9, alto); sombra(0.4, 0.4, 0, -0.38, alto);

  const mesa = new THREE.Group(); posto.add(mesa);
  caixa(0.86, 0.08, 2.5, M(0x4b6b78), 0, -0.042, 0.22, mesa);
  const patas = [-1, 1].flatMap(s => [-0.9, 1.35].map(z => caixa(0.05, 1, 0.05, M(0x3b444b), s * 0.36, 0, z, mesa)));

  // Regreta co cable pelado
  const perigo = new THREE.Group(); alto.add(perigo); perigo.position.set(0.39, 0, 0.72);
  caixa(0.07, 0.035, 0.24, M(0xf2f0ea), 0, 0.02, 0, perigo);
  const inter = caixa(0.035, 0.02, 0.045, M(0xe0301e, 0.4, { emissive: 0xe0301e, emissiveIntensity: 0.9 }), 0, 0.045, -0.08, perigo);
  const cable = new THREE.CatmullRomCurve3([[0, 0.02, -0.12], [0.02, 0.008, -0.2], [-0.03, 0.008, -0.15], [-0.02, 0.012, -0.24]].map(p => new THREE.Vector3(...p)));
  perigo.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 24, 0.005, 6), M(0x202020)));
  const chispa = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
  chispa.position.set(-0.02, 0.014, -0.245); perigo.add(chispa);

  // Teléfono
  const movil = new THREE.Group(); alto.add(movil); movil.position.set(-0.36, 0.008, 0.8);
  caixa(0.155, 0.012, 0.08, M(0x15181b, 0.3), 0, 0, 0, movil);
  const pant = t => (g, w, h) => {
    g.fillStyle = t ? '#0f6b3c' : '#123'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 150px sans-serif'; g.fillText('112', w / 2, h / 2 + 30);
    g.font = '42px sans-serif'; g.fillText(t ? 'altofalante' : 'emerxencias', w / 2, h / 2 + 110);
  };
  const pApagada = etiqueta(0.074, 0.148, pant(false), 0, 0.0065, 0, movil), pAcesa = etiqueta(0.074, 0.148, pant(true), 0, 0.0068, 0, movil);

  // DEA
  const dea = new THREE.Group(); alto.add(dea); dea.position.set(-0.27, 0, -0.78);
  caixa(0.24, 0.08, 0.3, M(0xf0b51d, 0.5), 0, 0.04, 0, dea);
  caixa(0.2, 0.006, 0.26, M(0x2b2f33, 0.6), 0, 0.082, 0, dea);
  etiqueta(0.13, 0.04, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b7a43'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText('DEA ♥', w / 2, h / 2 + 20); }, 0.07, 0.087, 0, dea);
  const boton = (cor, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.016, 24), M(cor, 0.4, { emissive: cor, emissiveIntensity: 0 }));
    m.position.set(-0.045, 0.092, z); dea.add(m); return m;
  };
  const bOn = boton(0x1fa055, -0.07), bDescarga = boton(0xe8601c, 0.07);
  etiqueta(0.05, 0.022, (g, w, h) => { g.fillStyle = '#2b2f33'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 74px sans-serif'; g.textAlign = 'center'; g.fillText('ON', w / 2, 84); }, -0.088, 0.0862, -0.07, dea);
  etiqueta(0.05, 0.022, (g, w, h) => { g.fillStyle = '#2b2f33'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb36b'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.fillText('⚡', w / 2, 86); }, -0.088, 0.0862, 0.07, dea);

  // Parches: cada un leva debuxado onde vai, coma os de verdade
  const debuxo = lado => textura(192, 256, (g, w, h) => {
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c3cacc'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.strokeStyle = '#25506b'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, 58, 24, 0, 7);
    g.moveTo(40, 235); g.lineTo(34, 110); g.quadraticCurveTo(w / 2, 82, w - 34, 110); g.lineTo(w - 40, 235); g.stroke();
    g.fillStyle = '#d9512c'; lado ? g.fillRect(122, 165, 26, 44) : g.fillRect(54, 118, 38, 32);   // de fronte, a dereita do paciente cae á esquerda
  });
  const parches = [0, 1].map(i => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.113, 7, 9), new THREE.MeshStandardMaterial({ map: debuxo(i), roughness: 0.7, side: THREE.DoubleSide }));
    m.userData.i = i; alto.add(m); return m;
  });

  // Marcadores: aro que latexa sobre o que toca facer
  const aro = (r, cor) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 8, 40), new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: 0.9 }));
    m.rotation.x = Math.PI / 2; m.renderOrder = 5; m.visible = false; alto.add(m); return m;
  };
  const guias = [aro(0.09, 0x00b3a4), aro(0.09, 0x00b3a4)];

  const mundo = {
    posto, alto, vitima, perigo, inter, chispa, movil, dea, bOn, bDescarga, parches, guias,
    situa(x, z, xiro, altura) {
      posto.position.set(x, 0, z); posto.rotation.y = xiro; alto.position.y = altura;
      mesa.visible = altura > 0.15; mesa.position.y = altura;
      const l = Math.max(0.05, altura - 0.08);
      for (const p of patas) { p.scale.y = l; p.position.y = -0.08 - l / 2; }
      posto.updateWorldMatrix(true, true);
    },
    marca(...puntos) { guias.forEach((g, i) => { g.visible = !!puntos[i]; if (puntos[i]) g.position.copy(puntos[i]); }); },
    gardaParche(m) {
      if (m.parent !== alto) alto.add(m);
      m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(0.085, 0.113, 7, 9);
      m.position.set(-0.27, 0.1, -0.56 + m.userData.i * 0.095); m.position.y = 0.02;
      m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ'); m.scale.setScalar(0.8); m.userData.posto = false;
    },
    // Pega o parche adaptándoo á curva do torso.
    pegaParche(m, punto, normal) {
      m.scale.setScalar(1); m.userData.posto = true; m.userData.punto = punto.clone();
      const n = normal.clone().normalize(), arr = new THREE.Vector3(0, 0, -1).addScaledVector(n, n.z).normalize();
      const der = arr.clone().cross(n), rc = new THREE.Raycaster();
      m.position.set(0, 0, 0); m.quaternion.identity();
      const p = m.geometry.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3(), dir = n.clone().negate();
      const nw = dir.clone().transformDirection(alto.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.copy(punto).addScaledVector(der, p.getX(i)).addScaledVector(arr, p.getY(i));
        rc.set(alto.localToWorld(o.copy(v).addScaledVector(n, 0.12)), nw); rc.far = 0.3;
        const h = rc.intersectObject(vitima.torso, false)[0];
        if (h) v.copy(alto.worldToLocal(h.point.clone()));
        v.addScaledVector(n, 0.004); p.setXYZ(i, v.x, v.y, v.z);
      }
      p.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    },
    reinicia() {
      vitima.reinicia(); mundo.marca(); perigo.visible = true; chispa.visible = true;
      inter.material.emissiveIntensity = 0.9; pApagada.visible = true; pAcesa.visible = false;
      dea.visible = false; bOn.material.emissiveIntensity = bDescarga.material.emissiveIntensity = 0;
      for (const p of parches) { mundo.gardaParche(p); p.visible = false; }
    },
    desconecta() { chispa.visible = false; inter.material.emissiveIntensity = 0; },
    chama() { pApagada.visible = false; pAcesa.visible = true; },
    actualiza(t) {
      if (chispa.visible) chispa.scale.setScalar(Math.random() < 0.3 ? 1.5 : 0.4);
      const s = 1 + 0.12 * Math.sin(t * 5); for (const g of guias) g.scale.set(s, s, 1);
    },
  };
  mundo.situa(0, -0.55, Math.PI / 2, 0); mundo.reinicia();
  return mundo;
}
