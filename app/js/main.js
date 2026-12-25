import * as THREE from 'three';
import { creaMundo } from './escena.js';
import { Panel, Medidor } from './ui.js';
import { Entrada } from './entrada.js';
import { Sesion } from './protocolo.js';
import { activaSon, estadoVoz, pulsoMetronomo, sons, son, cala } from './son.js';
import { TEMPOS } from './config.js';
import { gardaResultado, pintaHistorial } from './historial.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setFoveation(1);
$('vista').append(renderer.domElement);

const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(68, 1, 0.03, 40);
camara.rotation.order = 'YXZ';
const mundo = creaMundo(escena), panel = new Panel(), medidor = new Medidor();
mundo.alto.add(panel.mesh, medidor.mesh);
// Os paneis miran cara ao reanimador, que está no lado -X.
medidor.mesh.position.set(0.62, 0.42, 0); medidor.mesh.rotation.set(-0.35, -Math.PI / 2, 0, 'YXZ');
const entrada = new Entrada(renderer, escena, camara);
const opcions = { modo: 'aire', nivel: 'guiado', altura: 'chan', duracion: 'completa' };
let sesion = null;

function colocaPanel() {
  // Na calibración a vítima aínda non está situada: o panel vai fronte ao usuario.
  if (sesion?.fase === 'calibra') {
    if (panel.mesh.parent !== escena) { escena.add(panel.mesh); }
    const p = camara.getWorldPosition(new THREE.Vector3()), d = camara.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    if (panel.mesh.userData.fixo) return;
    panel.mesh.userData.fixo = true; panel.mesh.position.set(p.x + d.x * 1.6, 1.15, p.z + d.z * 1.6); panel.mesh.lookAt(p.x, 1.15, p.z);
  } else if (panel.mesh.parent !== mundo.alto || panel.mesh.userData.fixo !== false) {
    panel.mesh.userData.fixo = false; mundo.alto.add(panel.mesh);
    panel.mesh.position.set(1.15, 0.92, 0); panel.mesh.rotation.set(-0.1, -Math.PI / 2, 0, 'YXZ');
  }
}

function situaPorDefecto() {
  const alto = opcions.modo === 'aire' && opcions.altura === 'mesa' ? 0.6 : 0;
  if (!renderer.xr.isPresenting) {
    mundo.situa(0, -0.55, Math.PI / 2, alto);
    camara.position.set(0, 1.35 + alto, 0.35); camara.rotation.set(-0.6, 0, 0); return;
  }
  const p = camara.getWorldPosition(new THREE.Vector3()), d = camara.getWorldDirection(new THREE.Vector3()).setY(0);
  if (d.lengthSq() < 0.01) d.set(0, 0, -1); d.normalize();
  mundo.situa(p.x + d.x * 0.55, p.z + d.z * 0.55, Math.atan2(-d.z, d.x), alto);
}

function menu(resultado = null) {
  sesion = null; mundo.reinicia(); mundo.posto.visible = true; medidor.mesh.visible = false;
  if (resultado) {
    panel.pon({ titulo: 'Resultado', resultado, botons: [{ t: 'Repetir', fn: comeza }, { t: 'Menú', fn: () => menu() }] });
    return;
  }
  const op = (clave, valor, t, fila) => ({ t, fila, sel: opcions[clave] === valor, fn: () => { opcions[clave] = valor; if (clave === 'altura' || clave === 'modo') situaPorDefecto(); menu(); } });
  panel.pon({ titulo: 'Simulador de RCP con DEA', texto: 'Escolle como queres practicar.', botons: [
    op('modo', 'aire', 'No aire', 1), ...(renderer.xr.isPresenting ? [op('modo', 'manequin', 'Con manequín ou coxín', 1)] : []),
    op('altura', 'chan', 'Vítima no chan', 2), op('altura', 'mesa', 'Vítima en alto', 2),
    op('nivel', 'guiado', 'Guiado', 3), op('nivel', 'exame', 'Exame, sen axudas', 3),
    op('duracion', 'completa', '2 min tras a descarga', 4), op('duracion', 'curta', 'Versión curta (45 s)', 4),
    { t: 'Comezar', fila: 5, pri: true, fn: comeza }] });
}

function comeza() {
  cala(); if (!renderer.xr.isPresenting) opcions.modo = 'aire';
  situaPorDefecto();
  sesion = new Sesion({ mundo, entrada, panel, medidor, camara, opcions: { ...opcions }, aoRematar: r => {
    if (r) { gardaResultado($('alumno').value, opcions, r); pintaHistorial(); }
    if (opcions.modo === 'manequin' && !r) situaPorDefecto();
    menu(r);
  } });
  globalThis.sesionRCP = sesion;      // para depurar desde a consola
  sesion.executa();
}

// --- Obxectos cos que se pode interactuar ---------------------------------------
const S = f => (...a) => sesion && f(...a), activa = f => () => !!sesion && f(sesion);
entrada.rexistra(panel.mesh, { activo: () => true, inicio: (p, h) => { const i = h?.uv ? panel.enUV(h.uv) : -1; if (i >= 0) { sons.clic(); panel.preme(i); } } });
const valora = s => s.fase === 'valoracion' && !s.valorando;
const accion = (malla, a, raio) => entrada.rexistra(malla, { activo: activa(valora), raio, inicio: S(() => sesion.toca(a)) });
accion(mundo.perigo, 'seguridade', 0.13); accion(mundo.movil, 'aviso', 0.13);
mundo.vitima.zonaOmbros.forEach(z => accion(z, 'consciencia', 0.1)); accion(mundo.vitima.zonaCabeza, 'respiracion', 0.14);
entrada.rexistra(mundo.vitima.zonaCabeza, { activo: activa(s => s.detectorActivo && s.fase !== 'valoracion'), raio: 0.17, inicio: S(() => sesion.gatilloBoca(true)), fin: S(() => sesion.gatilloBoca(false)) });
entrada.rexistra(mundo.bOn, { activo: activa(s => s.dea === 'apagado' && s.fase === 'dea'), raio: 0.06, inicio: S(() => sesion.botonDEA('on')) });
entrada.rexistra(mundo.bDescarga, { activo: activa(s => s.dea === 'cargado'), raio: 0.06, inicio: S(() => sesion.botonDEA('descarga')) });
mundo.parches.forEach(m => entrada.rexistra(m, { activo: activa(s => s.podeColler(m)), raio: 0.08, inicio: S(p => sesion.colle(p, m)) }));
entrada.aoPremer = activaSon; entrada.aoSeleccionar = p => sesion?.seleccion(p); entrada.aoSoltar = p => sesion?.solta(p);

// --- Bucle -----------------------------------------------------------------------
let previo = 0, porSituar = 0;
renderer.setAnimationLoop(ms => {
  const dt = Math.min(0.25, Math.max(0, (ms - previo) / 1000)); previo = ms;
  if (porSituar && --porSituar === 0) { situaPorDefecto(); menu(); }
  entrada.actualiza(dt); sesion?.actualiza(dt); colocaPanel();
  const p = entrada.todos().find(q => q.sobre?.malla === panel.mesh && q.hit?.uv); panel.apunta(p ? panel.enUV(p.hit.uv) : -1);
  mundo.vitima.actualiza(dt); mundo.actualiza(ms / 1000); pulsoMetronomo();
  renderer.render(escena, camara);
});

function tamano() {
  if (renderer.xr.isPresenting) return;
  const r = $('vista').getBoundingClientRect(); if (!r.width) return;
  renderer.setSize(r.width, r.height); camara.aspect = r.width / r.height; camara.updateProjectionMatrix();
}
addEventListener('resize', tamano);

// --- Páxina ------------------------------------------------------------------------
const abre = () => { activaSon(); document.body.classList.add('dentro'); tamano(); };
$('voz').onchange = e => { son.voz = e.target.checked; };
$('ordenador').onclick = () => { abre(); situaPorDefecto(); menu(); renderer.domElement.focus(); document.activeElement.blur(); };
const pecha = () => { sesion?.aborta(); cala(); document.body.classList.remove('dentro'); requestAnimationFrame(tamano); };
$('sair').onclick = pecha;
$('vr').onclick = async () => {
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
    abre(); await renderer.xr.setSession(s); porSituar = 10;     // uns fotogramas para ter a posición da cabeza
    s.addEventListener('end', pecha);
    // Ao entrar en RV o navegador pode pausar o son: reactívase cando a sesión xa se ve.
    s.addEventListener('visibilitychange', () => { if (s.visibilityState === 'visible') activaSon(); });
  } catch (e) { $('estado').textContent = 'Non se puido abrir a sesión de realidade virtual: ' + e.message; }
};
(async () => {
  const si = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  $('vr').disabled = !si;
  $('estado').textContent = si ? 'Gafas listas.' : !isSecureContext ? 'Abre esta páxina por HTTPS: sen conexión segura, as gafas non permiten realidade virtual.'
    : 'Este navegador non ten realidade virtual. Abre esta mesma páxina nas Quest 2.';
})();
pintaHistorial(); tamano(); menu(); situaPorDefecto();
globalThis.appRCP = { estadoVoz, TEMPOS, mundo, panel, entrada, camara, renderer, opcions };
