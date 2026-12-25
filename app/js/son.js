// Sons sintetizados e voz. Nada se descarga: todo sae de WebAudio e da voz do navegador.
let ctx = null, seguinte = 0;
export const son = { voz: true, metronomo: 0 };

export function activaSon() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    cargaVoces().catch(e => console.warn('Non se puideron cargar as locucións:', e));
  }
  ctx.resume();
}

function ton(f, dur, vol = 0.15, tipo = 'sine', cando = 0, fFin = f) {
  if (!ctx) return;
  const t = ctx.currentTime + cando, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(fFin, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}

function sopro(dur, freq, vol) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start();
}

export const sons = {
  compresion: ok => ton(ok ? 110 : 80, 0.09, 0.35, 'sine', 0, 50),
  clic: () => ton(700, 0.05, 0.08, 'triangle'),
  ben: () => { ton(660, 0.12, 0.12); ton(880, 0.18, 0.12, 'sine', 0.1); },
  mal: () => ton(220, 0.25, 0.12, 'square', 0, 160),
  aire: () => sopro(1, 900, 0.5),
  boqueada: () => sopro(0.7, 380, 0.9),
  chamada: () => { ton(425, 0.5, 0.08); ton(425, 0.5, 0.08, 'sine', 0.8); },
  dea: () => { ton(1000, 0.12, 0.1, 'square'); ton(1000, 0.12, 0.1, 'square', 0.25); },
  carga: s => ton(400, s, 0.08, 'sawtooth', 0, 1600),
  descarga: () => { ton(120, 0.25, 0.6, 'square', 0, 40); sopro(0.15, 2000, 0.8); },
  serea: () => { for (let i = 0; i < 4; i++) ton(i % 2 ? 660 : 880, 0.45, 0.06, 'triangle', i * 0.45); },
};

export function pulsoMetronomo() {
  if (!ctx || !son.metronomo) { seguinte = 0; return; }
  const agora = ctx.currentTime;
  if (seguinte < agora - 0.2) seguinte = agora + 0.05;
  while (seguinte < agora + 0.12) { ton(1200, 0.03, 0.12, 'square', seguinte - agora); seguinte += 60 / son.metronomo; }
}

// Locucións gravadas (app/voz): o navegador das Quest non trae voces propias.
// Se unha frase non ten gravación, próbase coa voz do navegador, se hai algunha.
const locucions = new Map();
let falando = null, pendente = null;

async function cargaVoces() {
  const base = new URL('../voz/', import.meta.url);
  const indice = await (await fetch(new URL('indice.json', base))).json();
  await Promise.all(Object.entries(indice).map(async ([texto, f]) => {
    const r = await fetch(new URL(f, base));
    if (r.ok) locucions.set(texto, await ctx.decodeAudioData(await r.arrayBuffer()));
  }));
  // Se algo se dixo mentres cargaba, aínda chega a tempo.
  if (pendente && performance.now() - pendente.t < 4000) di(pendente.texto);
}

function calaVoz() {
  pendente = null;
  if (falando) { falando.onended = null; falando.stop(); falando = null; }
  window.speechSynthesis?.cancel();
}

function vozNavegador(texto) {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  const v = ['gl', 'es', 'pt'].map(l => vs.find(x => x.lang.toLowerCase().startsWith(l))).find(Boolean);
  if (!v) return;
  const u = new SpeechSynthesisUtterance(texto);
  u.voice = v; u.lang = v.lang; speechSynthesis.speak(u);
}

export function di(texto) {
  calaVoz();
  if (!son.voz || !ctx) return;
  const b = locucions.get(texto);
  if (!b) { if (locucions.size) vozNavegador(texto); else pendente = { texto, t: performance.now() }; return; }
  const s = falando = ctx.createBufferSource(), g = ctx.createGain();
  g.gain.value = 1; s.buffer = b; s.connect(g).connect(ctx.destination);
  s.onended = () => { if (falando === s) falando = null; };
  s.start();
}
export const estadoVoz = () => ({ cargadas: locucions.size, falando: !!falando, contexto: ctx?.state });
export function cala() { calaVoz(); son.metronomo = 0; }
