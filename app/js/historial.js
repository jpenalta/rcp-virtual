// Resultados gardados só neste navegador. Exportables a CSV.
const CLAVE = 'rcp-historial';
const le = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? []; } catch { return []; } };
const $ = id => document.getElementById(id), n1 = x => x.toFixed(1).replace('.', ',');

export function gardaResultado(alumno, o, r) {
  const m = r.medidas, h = le();
  h.unshift({ data: new Date().toLocaleString('gl-ES'), alumno: alumno.trim() || 'Sen nome', modo: o.modo, nivel: o.nivel, total: r.total,
    comps: m.n, prof: m.profMedia * 100, ritmo: m.ritmoMedio, profOk: m.prof * 100, ritmoOk: m.ritmo * 100, recuo: m.recuo * 100,
    fraccion: m.fraccion * 100, vents: m.vents, erros: r.erros.join(' ') });
  try { localStorage.setItem(CLAVE, JSON.stringify(h.slice(0, 500))); } catch { /* sen almacenamento */ }
}

export function pintaHistorial() {
  const h = le(), t = $('filas'); t.replaceChildren(); $('historial').hidden = !h.length;
  for (const x of h.slice(0, 30)) {
    const tr = document.createElement('tr');
    for (const v of [x.data, x.alumno, x.nivel, x.modo === 'aire' ? 'aire' : 'manequín', x.total, n1(x.prof) + ' cm', Math.round(x.ritmo)]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    t.append(tr);
  }
}

$('csv').onclick = () => {
  const h = le(), cols = Object.keys(h[0] ?? {});
  // O apóstrofo evita que unha folla de cálculo execute un nome coma se fose fórmula.
  const cela = v => { let s = typeof v === 'number' ? n1(v) : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"`; };
  const txt = '\ufeff' + [cols.join(';'), ...h.map(x => cols.map(c => cela(x[c])).join(';'))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = 'resultados_rcp.csv'; a.click();
};
let armado = 0;
$('borra').onclick = e => {
  if (Date.now() < armado) { localStorage.removeItem(CLAVE); pintaHistorial(); armado = 0; e.target.textContent = 'Borrar resultados'; }
  else { armado = Date.now() + 4000; e.target.textContent = 'Preme outra vez para borrar'; setTimeout(() => { e.target.textContent = 'Borrar resultados'; }, 4000); }
};
