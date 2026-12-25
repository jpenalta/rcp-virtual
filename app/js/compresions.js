// Detector de compresións: lóxica pura, sen Three.js, para poder probalo á parte.
// Recibe a altura da man (m) e o tempo (s), e busca mínimos e máximos.
const HISTERESE = 0.012;   // cambio de sentido mínimo para non contar tremores
const PROF_MIN = 0.02;     // por debaixo disto non é unha compresión
const QUIETO_S = 0.5, QUIETO_M = 0.006;

export class DetectorCompresions {
  constructor(aoComprimir = () => {}) { this.aoComprimir = aoComprimir; this.reinicia(); }

  reinicia() {
    this.base = null;        // altura do peito en repouso
    this.sentido = 0; this.min = Infinity; this.max = -Infinity;
    this.historial = []; this.picos = []; this.ultima = null; this.tUltima = -Infinity;
    this.profundidade = 0;
  }

  // A man deixa o peito: a última compresión recuperou de todo.
  solta() {
    this.sentido = 0; this.min = Infinity; this.max = -Infinity;
    this.historial.length = 0; this.profundidade = 0; this.ultima = null;
  }

  actualiza(t, y, desvio = 0) {
    // Mans quietas sobre o peito => nova altura de referencia.
    const h = this.historial;
    h.push([t, y]);
    while (h.length > 2 && t - h[1][0] >= QUIETO_S) h.shift();
    if (t - h[0][0] >= QUIETO_S && t - this.tUltima > 1.5) {
      let a = Infinity, b = -Infinity, s = 0;
      for (const [, v] of h) { a = Math.min(a, v); b = Math.max(b, v); s += v; }
      if (b - a < QUIETO_M) this.base = s / h.length;
    }

    if (this.sentido === 0) {
      this.min = Math.min(this.min, y); this.max = Math.max(this.max, y);
      if (y < this.max - HISTERESE) { this.sentido = -1; this.min = y; this.tMin = t; }
      else if (y > this.min + HISTERESE) { this.sentido = 1; this.max = y; }
    } else if (this.sentido < 0) {
      if (y < this.min) { this.min = y; this.tMin = t; }
      if (y > this.min + HISTERESE) { this.#fondo(desvio); this.sentido = 1; this.max = y; }
    } else {
      if (y > this.max) this.max = y;
      if (y < this.max - HISTERESE) { this.#cima(); this.sentido = -1; this.min = y; this.tMin = t; }
    }
    this.profundidade = this.base === null ? 0 : Math.max(0, this.base - y);
  }

  #fondo(desvio) {
    if (this.base === null) return;
    const prof = this.base - this.min;
    if (prof < PROF_MIN) return;
    this.ultima = { t: this.tMin, prof, desvio, residuo: 0 };
    this.tUltima = this.tMin;
    this.aoComprimir(this.ultima);
  }

  #cima() {
    if (this.base === null) { this.base = this.max; return; }
    if (this.ultima) this.ultima.residuo = Math.max(0, this.base - this.max);
    // Se tres picos seguidos quedan por riba da referencia, o agarre cambiou.
    this.picos.push(this.max); if (this.picos.length > 3) this.picos.shift();
    if (this.picos.length === 3) {
      const m = Math.min(...this.picos);
      if (m > this.base + 0.01) { this.base = m; this.picos.length = 0; }
    }
  }
}

// Ritmo suavizado (compresións/min) das últimas 5 pausas entre compresións.
export function ritmo(comps, ata = comps.length) {
  const iv = [];
  for (let i = ata - 1; i > 0 && iv.length < 5; i--) {
    const d = comps[i].t - comps[i - 1].t;
    if (d > 1.5) break;
    iv.push(d);
  }
  return iv.length < 2 ? null : 60 * iv.length / iv.reduce((a, b) => a + b, 0);
}
