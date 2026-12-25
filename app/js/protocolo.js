// Desenvolvemento do caso: SVB con DEA para un reanimador (ERC 2025).
import * as THREE from 'three';
import { OBX, TEMPOS, METRONOMO } from './config.js';
import { DetectorCompresions, ritmo } from './compresions.js';
import { avalia, datosBaleiros } from './avaliacion.js';
import { PEITO, FRONTE, BOCA, OMBROS, PARCHES } from './vitima.js';
import { son, sons, di, cala } from './son.js';

const ABORTA = Symbol('aborta');
const ORDE = ['seguridade', 'consciencia', 'aviso', 'respiracion'];
const GUIA = {
  seguridade: ['1 · Seguridade', 'Hai unha regreta cun cable pelado xunto á vítima.\nPreme o interruptor vermello para cortar a corrente antes de achegarte.'],
  consciencia: ['2 · Consciencia', 'Toca os ombros da vítima e abanéaa con suavidade.\nPregúntalle en voz alta: «Está ben?»'],
  aviso: ['3 · Aviso ao 112', 'Non responde. Colle o teléfono do chan e chama ao 112 co altofalante posto.\nChámase antes de valorar a respiración.'],
  respiracion: ['4 · Vía aérea e respiración', 'Pon a man na fronte e no queixo para abrir a vía aérea.\nMira, escoita e sente, durante 10 segundos como máximo.'],
};

export class Sesion {
  constructor({ mundo, entrada, panel, medidor, camara, opcions, aoRematar }) {
    Object.assign(this, { mundo, entrada, panel, medidor, camara, opcions, aoRematar });
    this.t = 0; this.esperas = []; this.acabada = false; this.fase = '';
    this.d = datosBaleiros(); this.guiado = opcions.nivel === 'guiado';
    this.vent = { feitas: 0, inicio: null, volta: false }; this.contaCiclo = 0; this.tFeedback = 0; this.confirma = 0;
    this.collido = null; this.contacto = false; this.detectorActivo = false; this.dwell = {};
    this.detector = new DetectorCompresions(c => this.#compresion(c));
    this.boqueadas = Math.random() < 0.5; this.tBoqueada = 4;
    mundo.reinicia(); medidor.pon({}); medidor.mesh.visible = false;
  }

  // --- Esperas ligadas ao reloxo da simulación -------------------------------
  ata(cond) { return new Promise((ok, mal) => this.esperas.push({ cond, ok, mal })); }
  agarda(s) { const f = this.t + s; return this.ata(() => this.t >= f); }
  aborta() { if (this.acabada) return; this.abortada = true; const e = this.esperas; this.esperas = []; e.forEach(x => x.mal(ABORTA)); }

  async executa() {
    try {
      if (this.opcions.modo === 'manequin') await this.#calibra();
      await this.#valoracion();
      await this.#rcpInicial();
      await this.#dea();
      await this.#rcpFinal();
      await this.#recuperacion();
    } catch (e) { if (e !== ABORTA) throw e; }
    this.acabada = true; cala(); this.detectorActivo = false; this.mundo.marca(); this.medidor.mesh.visible = false;
    if (this.cancelada) return this.aoRematar(null);
    this.aoRematar(avalia(this.d));
  }

  // Mensaxe no panel, sempre co botón de rematar.
  #di(titulo, texto, { aviso = '', botons = [], cor = '', voz = '' } = {}) {
    this.msx = { titulo, texto, aviso, botons, cor }; this.#pinta(); if (voz) di(voz);
  }
  #aviso(a) { this.msx.aviso = a; this.#pinta(); }
  #pinta() {
    const seguro = this.t < this.confirma;
    this.panel.pon({ ...this.msx, botons: [...this.msx.botons, {
      t: seguro ? 'Preme outra vez para rematar' : 'Rematar', fila: 99, sel: seguro,
      fn: () => { if (this.t < this.confirma) this.aborta(); else { this.confirma = this.t + 4; this.#pinta(); this.repinta = this.confirma; } },
    }] });
  }

  // --- Manequín: dous puntos para situar a vítima virtual sobre a real --------
  async #calibra() {
    this.fase = 'calibra'; this.mundo.posto.visible = false;
    const colle = async (titulo, texto) => {
      this.#di(titulo, texto, { voz: texto, botons: [{ t: 'Cancelar', fn: () => { this.cancelada = true; this.aborta(); } }] });
      this.punto = null; await this.ata(() => this.punto); sons.ben(); return this.punto;
    };
    const peito = await colle('Calibración 1 de 2', 'Pon a man (ou o mando) no centro do peito do manequín, tal como vas comprimir.\nSen premer o peito, aperta o gatillo ou xunta índice e polgar.');
    await this.agarda(0.6);
    let fronte;
    for (;;) {
      fronte = await colle('Calibración 2 de 2', 'Agora pon a man na fronte do manequín e volve apertar o gatillo.');
      if (Math.hypot(fronte.x - peito.x, fronte.z - peito.z) > 0.2) break;
      this.#aviso('Os dous puntos están demasiado xuntos.'); await this.agarda(1.5);
    }
    const xiro = Math.atan2(-(fronte.x - peito.x), -(fronte.z - peito.z));
    this.mundo.situa(peito.x, peito.z, xiro, peito.y - PEITO.y);
    this.mundo.posto.visible = true; this.fase = '';
  }

  // --- Valoración inicial -----------------------------------------------------
  async #valoracion() {
    this.fase = 'valoracion'; this.accion = null;
    if (!this.guiado) this.#di('Atopas unha persona no chan', 'Estás ti só. Avalía a situación e actúa.', { voz: 'Atopas unha persona no chan. Actúa.' });
    for (;;) {
      const seg = ORDE.find(a => this.d.feitos[a] == null);
      if (this.guiado) {
        if (!seg) return;
        const [ti, te] = GUIA[seg]; this.#di(ti, te, { voz: te }); this.#marcaPaso(seg);
      } else this.detectorActivo = true;
      this.accion = null;
      await this.ata(() => this.accion || (!this.guiado && this.d.comps.length > 0));
      if (!this.accion) {                       // no exame, comprimir pecha a valoración
        if (this.d.feitos.respiracion == null) this.d.erros.push('Comezaches a RCP sen valorar a respiración.');
        return;
      }
      if (this.guiado && this.accion !== seg) { sons.mal(); this.#aviso('Aínda non: falta o paso indicado.'); await this.agarda(1.5); continue; }
      if (this.d.feitos[this.accion] != null) continue;
      await this.#fai(this.accion);
    }
  }

  #marcaPaso(a) {
    const m = this.mundo, l = o => m.alto.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    ({ seguridade: () => m.marca(l(m.inter)), consciencia: () => m.marca(...OMBROS), aviso: () => m.marca(l(m.movil)), respiracion: () => m.marca(FRONTE) })[a]();
  }

  async #fai(a) {
    const { d, mundo: m } = this, exame = !this.guiado;
    d.feitos[a] = this.t; d.orde.push(a); m.marca();
    if (a === 'seguridade') { m.desconecta(); sons.ben(); this.#di('Zona segura', 'A corrente está cortada.', { voz: 'Zona segura' }); await this.agarda(1.8); }
    if (a === 'consciencia') {
      if (exame && d.feitos.seguridade == null) d.erros.push('Tocaches a vítima sen asegurar a zona.');
      m.vitima.abalo = 1.5; this.#di('Consciencia', '«Está ben? Escóitame?»', { voz: 'Está ben? Escóitame?' });
      await this.agarda(2.5); this.#di('Consciencia', 'A vítima non responde.', { voz: 'Non responde' }); await this.agarda(1.9);
    }
    if (a === 'aviso') {
      m.chama(); sons.chamada(); this.#di('112', 'Chamando…'); await this.agarda(2);
      this.#di('112', '«112, emerxencias. Enviamos unha ambulancia e pedimos que che acheguen un DEA. Deixa o altofalante posto.»', { voz: '112, emerxencias. Enviamos unha ambulancia. Deixa o altofalante posto.' });
      await this.agarda(7);
    }
    if (a === 'respiracion') {
      m.vitima.metaInclinacion = 1; const t0 = this.t;
      if (this.boqueadas) this.tBoqueada = 2;
      let r = null; this.valorando = true;
      const bot = [{ t: 'Si, respira normal', fn: () => { r = true; } }, { t: 'Non respira normal', fn: () => { r = false; } }];
      this.#di('Respira con normalidade?', 'Vía aérea aberta. Observa o peito e escoita.', { botons: bot, voz: 'Respira con normalidade?' });
      for (;;) {
        await this.ata(() => r !== null); d.tRespiracion ??= this.t - t0;
        if (r === false) break;
        if (!d.erros.some(e => e.includes('respiraba'))) d.erros.push('Diches que respiraba con normalidade.');
        d.respiracionErro = true; r = null; sons.mal();
        this.#aviso(this.boqueadas ? 'Esas boqueadas illadas non son respiración normal: trátase como parada.' : 'O peito non se move. Volve mirar.');
      }
      this.valorando = false; d.respiracionOk = !d.respiracionErro;
      if (this.guiado) {
        this.#di('Parada cardíaca', (this.boqueadas ? 'As boqueadas son un signo de parada. ' : '') + (d.tRespiracion > OBX.respiracionMax ? 'Tardaches máis de 10 segundos. ' : '') + 'Comeza a RCP.', { cor: 'alerta', voz: 'Comeza a RCP' });
        await this.agarda(3);
      } else this.#di('Actúa', 'A vítima non respira con normalidade.');
    }
  }

  // --- RCP --------------------------------------------------------------------
  #comezaRCP() { this.detectorActivo = true; this.mundo.vitima.mascara.visible = true; this.mundo.vitima.metaInclinacion = 1; this.medidor.mesh.visible = this.guiado; }

  #textoRCP() {
    if (!this.guiado) return this.#di('RCP en marcha', 'Continúa ata que haxa un cambio.');
    if (this.contaCiclo >= OBX.compresions) {
      son.metronomo = 0; this.mundo.marca(BOCA);
      this.#di(`2 ventilacións (${Math.min(this.vent.feitas, 2)} de 2)`, 'Abre a vía aérea e insufla durante 1 segundo, ata ver que o peito sobe.\nAchega a cara á máscara, ou pon a man nela e mantén o gatillo 1 segundo.');
    } else {
      son.metronomo = METRONOMO; this.mundo.marca(this.contaCiclo ? null : PEITO);
      this.#di('30 compresións', 'Talón da man no centro do peito, brazos rectos e ombros enriba.\nAfunde de 5 a 6 cm e deixa que o peito suba de todo. Segue o ritmo.');
    }
  }

  #compresion(c) {
    const { d } = this;
    if (this.vent.feitas > 0) this.#pechaCiclo(c.t);
    d.comps.push(c); this.contaCiclo++; this.tUltimaComp = this.t;
    if (d.tDescarga != null && d.tReanudar == null) d.tReanudar = c.t - d.tDescarga;
    const ok = c.prof >= OBX.profMin - OBX.tolProf; sons.compresion(ok);
    if (this.fase === 'rcp' && (this.contaCiclo === 1 || this.contaCiclo === OBX.compresions)) {
      if (this.contaCiclo > 1 && this.guiado) di('Dúas ventilacións');
      this.#textoRCP();
    }
    if (this.guiado) this.#consello(c);
  }

  #consello(c) {
    const r = ritmo(this.d.comps), u = this.d.comps.slice(-4), previo = this.d.comps.at(-2);
    const maioria = f => u.length > 2 && u.filter(f).length > u.length / 2;
    let m = '';
    if (maioria(x => x.desvio > OBX.tolPosicion)) m = 'Volve ao centro do peito';
    else if (maioria(x => x.prof < OBX.profMin - OBX.tolProf)) m = 'Máis fondo';
    else if (maioria(x => x.prof > OBX.profMax + OBX.tolProf)) m = 'Non tan fondo';
    else if (previo && maioria(x => x.residuo > OBX.tolRecuo)) m = 'Deixa subir o peito';
    else if (r && r < OBX.ritmoMin) m = 'Máis rápido';
    else if (r && r > OBX.ritmoMax) m = 'Máis amodo';
    this.medidor.pon({ conta: this.contaCiclo, ritmo: r, prof: c.prof, consello: m || (r ? 'Ben, segue así' : '') });
    if (m && this.t - this.tFeedback > 5) { this.tFeedback = this.t; di(m); }
  }

  #pechaCiclo(t) {
    const ant = this.d.comps.at(-1);
    if (ant) this.d.pausas.push(t - ant.t);
    this.d.ciclos.push({ comps: this.contaCiclo, vents: this.vent.feitas });
    this.contaCiclo = 0; this.vent.feitas = 0;
  }

  #sopra(dt) {
    const v = this.vent, vit = this.mundo.vitima, cara = this.entrada.renderer.xr.isPresenting;
    let preto = false;
    if (cara && this.detectorActivo) {
      const b = this.mundo.alto.localToWorld(BOCA.clone()), dist = b.distanceTo(this.camara.getWorldPosition(new THREE.Vector3()));
      if (dist > 0.52) v.volta = false;
      preto = dist < 0.4 && !v.volta;
    }
    const sopra = this.detectorActivo && !this.tocarProhibido && (v.gatillo || preto);
    if (sopra && v.inicio === null) { v.inicio = this.t; v.cara = preto && !v.gatillo; sons.aire(); }
    // Coa cara non hai xeito de medir o sopro: dáse unha insuflación de 1 s e cómpre afastarse.
    const fin = v.inicio !== null && (!sopra || (v.cara && this.t - v.inicio >= OBX.insuflacion));
    if (fin) {
      const dur = this.t - v.inicio; v.inicio = null; if (v.cara) v.volta = true;
      if (dur > 0.25) {
        this.d.vents.push({ t: this.t, dur }); v.feitas++;
        if (this.guiado && this.fase === 'rcp') {
          this.#textoRCP();
          if (dur < OBX.insufMin) this.#aviso('Moi curta: insufla durante 1 segundo.');
          else if (dur > OBX.insufMax) this.#aviso('Moi longa: 1 segundo abonda.');
          if (v.feitas >= 2) { this.mundo.marca(PEITO); this.#di('Volve comprimir', 'Sen perder tempo: 30 compresións máis.', { aviso: this.msx.aviso, voz: 'Comprime' }); son.metronomo = METRONOMO; }
        }
      }
    }
    const meta = v.inicio !== null ? Math.min(1.4, (this.t - v.inicio) / OBX.insuflacion) : 0;
    vit.aire += (meta - vit.aire) * Math.min(1, dt * (meta ? 12 : 3));
  }

  async #rcpInicial() {
    this.fase = 'rcp'; this.#comezaRCP(); this.#textoRCP(); if (this.guiado) di('Trinta compresións no centro do peito');
    await this.ata(() => this.d.comps.length);
    const t0 = this.t;
    await this.ata(() => this.d.ciclos.length >= TEMPOS.ciclosAntesDEA || this.t - t0 > TEMPOS.maxAntesDEA);
  }

  // --- DEA --------------------------------------------------------------------
  async #dea() {
    const { mundo: m, d } = this, l = o => m.alto.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    this.fase = 'dea'; this.medidor.mesh.visible = false; m.dea.visible = true; son.metronomo = 0; d.tDEA = this.t; sons.dea();
    this.#di('Chegou o DEA', this.guiado ? 'Acéndeo axiña: preme o botón verde do aparello, xunto á cabeza.' : 'Unha persona déixao xunto á cabeza da vítima e vai agardar a ambulancia.', { voz: 'Aquí está o DEA' });
    if (this.guiado) m.marca(l(m.bOn));
    this.dea = 'apagado'; await this.ata(() => this.dea === 'aceso');
    m.bOn.material.emissiveIntensity = 1; m.vitima.descobre(true); m.parches.forEach(p => { p.visible = true; }); sons.dea();
    const pega = () => {
      const falta = m.parches.find(p => !p.userData.posto);
      this.#di('DEA', 'Peito descuberto. «Pegue os parches no peito do paciente».' + (this.guiado ? '\nColle un parche co gatillo, lévao ao seu sitio e solta. Un vai baixo a clavícula dereita; o outro, no costado esquerdo, baixo a axila.' : ''));
      if (this.guiado && falta) m.marca(l(falta), PARCHES[falta.userData.i]);
    };
    pega(); di('Pegue os parches no peito do paciente'); this.aoPegar = pega;
    await this.ata(() => m.parches.every(p => p.userData.posto)); this.aoPegar = null; m.marca();
    d.parchesOk = this.#parchesBen();

    await this.#analiza();
    this.#di('DEA: descarga aconsellada', '«Afástese do paciente. Cargando».', { cor: 'alerta', voz: 'Descarga aconsellada. Afástese do paciente' });
    sons.carga(TEMPOS.carga); await this.agarda(TEMPOS.carga);
    m.bDescarga.material.emissiveIntensity = 1; if (this.guiado) m.marca(l(m.bDescarga));
    this.#di('DEA: preme o botón de descarga', this.guiado ? 'Comproba que ninguén toca a vítima, avisa en voz alta e preme o botón laranxa.' : '«Preme agora o botón laranxa».', { cor: 'alerta', voz: 'Preme o botón de descarga' });
    this.dea = 'cargado';
    for (;;) {
      await this.ata(() => this.dea === 'descarga');
      if (!this.contacto) break;
      if (!d.contactoDescarga) d.erros.push('Premiches a descarga tocando a vítima.');
      d.contactoDescarga = true; sons.mal(); this.dea = 'cargado'; this.#aviso('PERIGO: estás a tocar a vítima! Afasta as mans.');
    }
    m.bDescarga.material.emissiveIntensity = 0; m.marca(); m.vitima.salto = 1; sons.descarga(); d.tDescarga = this.t;
    this.#permite();
  }

  // O DEA analiza só se ninguén toca a vítima.
  async #analiza() {
    this.medidor.mesh.visible = false; this.tocarProhibido = true; this.detectorActivo = false; this.detector.solta(); this.tProhibido = this.t; son.metronomo = 0;
    for (;;) {
      this.#di('DEA: analizando', '«Analizando o ritmo cardíaco. Non toque o paciente».', { cor: 'alerta', voz: 'Analizando o ritmo. Non toque o paciente' });
      const fin = this.t + TEMPOS.analise, marxe = this.t + 1.5;
      await this.ata(() => this.t >= fin || (this.contacto && this.t > marxe));
      if (this.t >= fin) return;
      sons.mal(); this.#aviso('Movemento detectado. Afasta as mans da vítima.'); await this.ata(() => !this.contacto);
    }
  }
  #permite() { this.tocarProhibido = false; this.d.tempoDEA += this.t - this.tProhibido; this.detectorActivo = true; this.contaCiclo = 0; this.vent.feitas = 0; }

  #parchesBen() {
    const [a, b] = this.mundo.parches.map(p => p.userData.punto), d = (p, i) => p.distanceTo(PARCHES[i]) <= OBX.tolParche;
    return (d(a, 0) && d(b, 1)) || (d(a, 1) && d(b, 0));          // a polaridade non importa
  }

  async #rcpFinal() {
    this.fase = 'rcp'; this.#comezaRCP(); this.#textoRCP(); di('Descarga efectuada. Comece a RCP');
    const dur = TEMPOS.rcpTrasDescarga[this.opcions.duracion], fin = this.t + dur;
    await this.ata(() => this.t >= fin);
    this.fase = 'dea'; await this.#analiza();
    this.#di('DEA: descarga non aconsellada', '«Descarga non aconsellada».', { voz: 'Non se aconsella a descarga' });
    await this.agarda(3); this.#permite(); this.detectorActivo = false;
  }

  async #recuperacion() {
    this.fase = 'fin'; const v = this.mundo.vitima; v.recupera(); v.mascara.visible = false; sons.boqueada();
    let r = null;
    this.#di('A vítima move a man e tose', 'Agora respira con normalidade, pero segue inconsciente. Que fas?', { voz: 'A vítima tose e respira', botons: [
      { t: 'Paro a RCP, vía aérea aberta e vixío. Deixo os parches postos', fila: 1, fn: () => { r = 'ben'; } },
      { t: 'Continúo coas compresións ata que chegue a ambulancia', fila: 2, fn: () => { r = 'rcp'; } },
      { t: 'Retiro os parches e apago o DEA', fila: 3, fn: () => { r = 'parches'; } }] });
    await this.ata(() => r);
    if (r === 'rcp') this.d.erros.push('Ao recuperar a respiración normal, a RCP detense.');
    if (r === 'parches') this.d.erros.push('Os parches quedan postos e o DEA aceso ata que chegue o equipo sanitario.');
    r === 'ben' ? sons.ben() : sons.mal(); sons.serea();
    this.#di('Chega a ambulancia', (r === 'ben' ? 'Correcto. ' : this.d.erros.at(-1) + ' ') + 'Fas a transferencia ao equipo sanitario.', { voz: 'Chega a ambulancia' });
    await this.agarda(3.5);
  }

  // --- Accións que chegan da entrada -------------------------------------------
  seleccion(p) {
    if (this.fase === 'calibra') {
      // Conta a man máis baixa: a outra pode estar apertando o gatillo.
      const m = this.entrada.todos().filter(q => q.seguido).sort((a, b) => a.pos.y - b.pos.y)[0];
      if (m && p.sobre?.malla !== this.panel.mesh) this.punto = m.pos.clone();
    }
  }
  toca(a) { if (this.fase === 'valoracion' && !this.valorando) this.accion = a; }
  gatilloBoca(si) { this.vent.gatillo = si && this.detectorActivo; }
  botonDEA(b) { if (b === 'on' && this.dea === 'apagado') this.dea = 'aceso'; if (b === 'descarga' && this.dea === 'cargado') this.dea = 'descarga'; }
  podeColler(m) { return this.fase === 'dea' && this.dea === 'aceso' && !this.collido && !m.userData.posto; }
  colle(p, m) { this.collido = { p, m }; sons.clic(); if (this.guiado) this.mundo.marca(PARCHES[m.userData.i]); }

  #sobreTorso(p) {
    const { vitima, alto } = this.mundo;
    // A man preto do torso proxecta o parche en vertical; se non, manda o raio.
    if (p.seguido) {
      const q = alto.worldToLocal(p.pos.clone());
      if (Math.abs(q.x) < 0.28 && q.z > -0.3 && q.z < 0.4 && q.y < 0.45) {
        const eixe = new THREE.Vector3(0, 0.09, q.z), o = alto.localToWorld(q.clone()), dir = alto.localToWorld(eixe).sub(o).normalize();
        this.rc ??= new THREE.Raycaster(); this.rc.set(o.addScaledVector(dir, -0.2), dir);
        const h = this.rc.intersectObject(vitima.torso, false)[0]; if (h) return h;
      }
    }
    return p.raio.intersectObject(vitima.torso, false)[0];
  }
  solta(p) {
    const c = this.collido; if (!c || c.p !== p) return; this.collido = null;
    const h = this.#sobreTorso(p), m = c.m;
    if (!h) { this.mundo.gardaParche(m); this.aoPegar?.(); return; }
    let punto = this.mundo.alto.worldToLocal(h.point.clone()), normal = h.face.normal;
    if (this.guiado) {
      // Con guía, o parche axústase só á posición correcta se o soltas preto dela.
      const meta = PARCHES[m.userData.i];
      if (punto.distanceTo(meta) <= OBX.imanParche) {
        const eixe = new THREE.Vector3(0, 0.09, meta.z), dir = eixe.clone().sub(meta).normalize(), a = this.mundo.alto;
        const rc = new THREE.Raycaster(a.localToWorld(meta.clone().addScaledVector(dir, -0.15)), dir.clone().transformDirection(a.matrixWorld));
        const i = rc.intersectObject(this.mundo.vitima.torso, false)[0];
        if (i) { punto = a.worldToLocal(i.point.clone()); normal = i.face.normal; }
      }
    }
    if (this.guiado && punto.distanceTo(PARCHES[m.userData.i]) > OBX.tolParche) {
      sons.mal(); this.mundo.gardaParche(m); this.aoPegar?.(); this.#aviso('Ese non é o sitio. Fíxate no debuxo do parche.'); return;
    }
    this.mundo.pegaParche(m, punto, normal); sons.ben(); this.aoPegar?.();
  }

  // --- Cada fotograma ------------------------------------------------------------
  actualiza(dt) {
    if (this.acabada) return;
    this.t += dt;
    const { mundo: m, entrada: e, detector: det } = this, v = m.vitima, xr = e.renderer.xr.isPresenting;
    if (this.repinta && this.t > this.repinta) { this.repinta = 0; this.#pinta(); }

    // Compresións: segue a man que está sobre o peito, sen cambiar mentres siga alí.
    if (!xr) {
      det.base ??= PEITO.y;
      if (this.detectorActivo) det.actualiza(this.t, PEITO.y - e.simulada);
      this.contacto = e.simulada > 0.01; v.compresion = this.detectorActivo ? e.simulada : 0;
    } else {
      this.contacto = false; const zona = []; const q = new THREE.Vector3();
      for (const p of e.punteiros) {
        if (!p.seguido) continue;
        m.alto.worldToLocal(q.copy(p.pos)); const r = Math.hypot(q.x, q.z), y = q.y - PEITO.y;
        if (Math.abs(q.x) < 0.27 && q.y > -0.1 && q.y < 0.32 && q.z > -0.52 && q.z < 1.3) this.contacto = true;
        if (r < 0.13 && y > -0.14 && y < 0.1) zona.push({ p, r, y: q.y });
        this.#roza(p, q, dt);
      }
      let man = zona.find(z => z.p === this.man) ?? zona.sort((a, b) => a.r - b.r)[0];
      if (!this.detectorActivo) man = null;
      if (man) {
        if (this.man !== man.p) { det.solta(); det.base = null; this.man = man.p; }
        det.actualiza(this.t, man.y, man.r); v.compresion = det.profundidade;
      } else { if (this.man) { det.solta(); this.man = null; } v.compresion = 0; }
    }
    this.medidor.move(v.compresion);
    this.#sopra(dt);

    if (this.boqueadas && this.d.feitos.respiracion != null && !this.d.comps.length || (this.boqueadas && this.valorando)) {
      this.tBoqueada -= dt; if (this.tBoqueada <= 0) { this.tBoqueada = 5.5; v.boqueo = 0.8; sons.boqueada(); }
    }
    if (this.collido) {
      const { p, m: parche } = this.collido, h = this.#sobreTorso(p);
      if (h) { parche.position.copy(m.alto.worldToLocal(h.point.clone())).addScaledVector(h.face.normal, 0.02); }
      else if (p.seguido) m.alto.worldToLocal(parche.position.copy(p.pos));
      else { const o = p.raio.ray.at(1.1, new THREE.Vector3()); m.alto.worldToLocal(parche.position.copy(o)); }
    }
    const listas = this.esperas; this.esperas = [];
    for (const x of listas) x.cond() ? x.ok() : this.esperas.push(x);
  }

  // Ombros e cabeza reaccionan ao tocalos un momento, sen gatillo.
  #roza(p, q, dt) {
    if (this.fase !== 'valoracion' || this.valorando) return;
    const preto = OMBROS.some(o => o.distanceTo(q) < 0.1) ? 'consciencia' : q.distanceTo(FRONTE) < 0.11 ? 'respiracion' : null;
    const s = p.dwell ??= { a: null, t: 0 };
    if (preto !== s.a) { s.a = preto; s.t = 0; } else if (preto && (s.t += dt) > 0.7) { s.t = -1e9; this.toca(preto); }
  }
}
