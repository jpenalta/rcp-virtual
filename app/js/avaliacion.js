// Puntuación (lóxica pura). O reparto de puntos é un criterio propio da aplicación,
// non unha escala oficial: cámbiao aquí se a túa rúbrica é outra.
import { OBX } from './config.js';
import { ritmo } from './compresions.js';

const pct = (n, d) => d ? n / d : 0;

export function mide(d) {
  const c = d.comps, n = c.length;
  const profOk = x => x.prof >= OBX.profMin - OBX.tolProf && x.prof <= OBX.profMax + OBX.tolProf;
  const ritmos = c.map((_, i) => ritmo(c, i + 1)).filter(x => x !== null);
  let activo = 0;
  for (let i = 1; i < n; i++) { const dt = c[i].t - c[i - 1].t; if (dt <= 1.5) activo += dt; }
  // O tempo no que o DEA obriga a non tocar non conta como pausa do reanimador.
  const total = n > 1 ? c[n - 1].t - c[0].t - (d.tempoDEA || 0) : 0;
  const v = d.vents;
  return {
    n,
    profMedia: n ? c.reduce((a, x) => a + x.prof, 0) / n : 0,
    ritmoMedio: ritmos.length ? ritmos.reduce((a, b) => a + b, 0) / ritmos.length : 0,
    prof: pct(c.filter(profOk).length, n),
    pouca: pct(c.filter(x => x.prof < OBX.profMin - OBX.tolProf).length, n),
    ritmo: pct(ritmos.filter(r => r >= OBX.ritmoMin && r <= OBX.ritmoMax).length, ritmos.length),
    recuo: pct(c.filter(x => x.residuo <= OBX.tolRecuo).length, n),
    posicion: pct(c.filter(x => x.desvio <= OBX.tolPosicion).length, n),
    fraccion: total > 0 ? Math.min(1, activo / total) : 0,
    vents: v.length,
    ventsOk: pct(v.filter(x => x.dur >= OBX.insufMin && x.dur <= OBX.insufMax).length, v.length),
    pausas: d.pausas,
    pausasOk: pct(d.pausas.filter(p => p <= OBX.pausaMax).length, d.pausas.length),
  };
}

const p100 = x => Math.round(x * 100) + ' %';
const seg = x => x == null ? 'non feito' : x.toFixed(1).replace('.', ',') + ' s';

export function avalia(d) {
  const m = mide(d), k = [];
  const paso = (nome, max, ok, detalle = '') => k.push({ nome, max, puntos: ok ? max : 0, ok: !!ok, detalle });
  const grao = (nome, max, x, detalle) => k.push({ nome, max, puntos: max * x, ok: x >= 0.8, detalle });
  const f = d.feitos;

  paso('Zona segura antes de achegarse', 6, f.seguridade != null && d.orde[0] === 'seguridade');
  paso('Comproba a consciencia', 6, f.consciencia != null);
  paso('Avisa ao 112', 6, f.aviso != null);
  paso('Chama antes de valorar a respiración', 4,
    f.aviso != null && (f.respiracion == null || f.aviso < f.respiracion));
  paso('Valora a respiración en 10 s ou menos', 8,
    d.respiracionOk && d.tRespiracion <= OBX.respiracionMax, seg(d.tRespiracion));

  // Con moi poucas compresións as porcentaxes non significan nada.
  const peso = Math.min(1, m.n / 60);
  grao('Profundidade de 5 a 6 cm', 15, m.prof * peso, `${p100(m.prof)}, media ${(m.profMedia * 100).toFixed(1).replace('.', ',')} cm`);
  grao('Ritmo de 100 a 120/min', 12, m.ritmo * peso, `${p100(m.ritmo)}, media ${Math.round(m.ritmoMedio)}/min`);
  grao('Recuperación completa do peito', 8, m.recuo * peso, p100(m.recuo));
  grao('Mans no centro do peito', 4, m.posicion * peso, p100(m.posicion));
  grao('Tempo dedicado a comprimir', 6, Math.min(1, m.fraccion / OBX.fraccionMin) * peso, p100(m.fraccion));

  grao('Insuflacións de arredor de 1 s', 6, m.ventsOk * Math.min(1, m.vents / 4), `${m.vents} feitas, ${p100(m.ventsOk)} ben`);
  grao('Pausas para ventilar de 10 s ou menos', 4, m.pausasOk, `${m.pausas.length} pausas`);

  paso('Parches ben colocados', 5, d.parchesOk);
  paso('Ninguén toca durante a descarga', 5, d.tDescarga != null && !d.contactoDescarga);
  paso('Volve comprimir axiña tras a descarga', 5, d.tReanudar != null && d.tReanudar <= OBX.reanudarMax, seg(d.tReanudar));

  return { total: Math.round(k.reduce((a, x) => a + x.puntos, 0)), criterios: k, medidas: m, erros: d.erros };
}

export function datosBaleiros() {
  return {
    comps: [], vents: [], pausas: [], ciclos: [], feitos: {}, orde: [], erros: [],
    tRespiracion: null, respiracionOk: false, parchesOk: false, contactoDescarga: false,
    tDEA: null, tDescarga: null, tReanudar: null, tempoDEA: 0,
  };
}
