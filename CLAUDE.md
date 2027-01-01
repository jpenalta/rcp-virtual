# Simulador de RCP con DEA (WebXR)

App en **galego** para practicar SVB con DEA (1 reanimador, vítima adulta) en Meta Quest 2 e no ordenador. Público: FP sanitaria. Guía de uso: `README.md`.

## Regras do proxecto
- Interface, voz, comentarios e nomes do código en galego.
- JavaScript con módulos ES, sen compilación nin npm. Three.js 0.188 vai en `app/vendor` (non editar) e cárgase por importmap.
- Os obxectivos clínicos seguen as guías **ERC 2025**. Non cambiar valores sen fonte. Puntuación e tolerancias son criterio propio.
- **`git push` a `main` publica en produción** (GitHub Pages, só `app/`): https://jpenalta.github.io/rcp-virtual/

## Comandos
- Servidor local HTTPS: `python3 servidor.py [porto]` → `https://localhost:8443` (WebXR esixe HTTPS). Crea o certificado en `.certs/`, ignorado por git.
- Probas: abrir `https://localhost:8443/probas/probas.html`; debe saír «TODO BEN». Só cobren `compresions.js` e `avaliacion.js`. Precisan navegador: neste equipo hai Firefox, pero non Node.
- Voz: `python3 ferramentas/xera_voz.py CARTAFOL_DO_MODELO` (precisa numpy, onnxruntime, lameenc e o modelo Celtia en ONNX).

## Mapa do código (`app/js/`)
| Ficheiro | Contido |
|---|---|
| `main.js` | Arranque, menú e opcións, rexistro de obxectos interactivos, bucle de render, entrada e saída de RV |
| `config.js` | `OBX` (obxectivos e tolerancias), `TEMPOS`, `METRONOMO` |
| `protocolo.js` | Clase `Sesion`: todo o caso, textos, consellos e erros |
| `compresions.js` | `DetectorCompresions` e `ritmo()`; lóxica pura, sen Three.js |
| `avaliacion.js` | `mide()`, `avalia()` (criterios que suman 100), `datosBaleiros()`; lóxica pura |
| `entrada.js` | `Entrada`: mandos, mans, rato e teclado unificados como «punteiros» |
| `escena.js` | `creaMundo()`: sala, perigo eléctrico, móbil, DEA, parches e marcadores |
| `vitima.js` | Modelo procedural da vítima e posicións anatómicas (`PEITO`, `FRONTE`, `BOCA`, `OMBROS`, `PARCHES`) |
| `ui.js` | `Panel` (texto e botóns en canvas) e `Medidor` (profundidade e ritmo) |
| `son.js` | Sons WebAudio, metrónomo e locucións (`di()`) |
| `historial.js` | Resultados en `localStorage` (`rcp-historial`, máx. 500) e CSV |

## Como funciona
- `Sesion.executa()` encadea: calibración (só manequín) → valoración → RCP inicial → DEA → RCP final → recuperación → `avalia()`.
- As fases agardan con `await this.ata(condición)` ou `this.agarda(s)`, que se resolven en `actualiza(dt)`. Usar o reloxo `this.t`, non `setTimeout`. Ao rematar antes de tempo, as esperas rexéitanse con `ABORTA`.
- `this.fase`, `this.dea`, `detectorActivo` e `tocarProhibido` deciden que accións se admiten en cada momento.
- Os datos do caso van en `this.d` (forma: `datosBaleiros()`).
- O DEA chega tras 2 ciclos ou 75 s. Tras a descarga, RCP de 120 s (`completa`) ou 45 s (`curta`).
- Opcións: `modo` aire/manequin, `nivel` guiado/exame, `altura` chan/mesa, `duracion` completa/curta. Manequín só en RV.
- Unidades: metros e segundos. Eixes locais da vítima (`mundo.alto`): Y arriba, cabeza a -Z, dereita da vítima a -X (onde está o reanimador), orixe baixo o centro do peito.

## Coidado con
- **Frases de voz:** búscanse polo texto exacto en `app/voz/indice.json`. Ao cambiar ou engadir unha en `protocolo.js`, hai que xerar a voz de novo; se non, úsase a voz do navegador e as Quest non teñen. O xerador só recoñece cadeas literais con comiñas simples en `voz: '…'`, `di('…')`, `m = '…'`, `GUIA` e `colle(…)`. Non borra os MP3 vellos.
- **Puntuación:** se cambian os criterios de `avalia()`, deben seguir sumando 100; actualizar tamén `probas.html`.
- **Profundidade:** mídese desde a altura de repouso (`base`), que se fixa coas mans quietas 0,5 s. No aire é só orientativa.
- **Ventilación coa cara:** as gafas non miden o aire; conta sempre 1 s. Con man e gatillo si se mide a duración.
- **Rendemento en Quest 2:** pezas fixas xuntadas con `funde()`; os paneis só se repintan ao cambiar.

## Depuración
Na consola: `sesionRCP` (sesión actual) e `appRCP` (mundo, panel, entrada, cámara, opcións, `TEMPOS`). No ordenador, a barra espazadora simula compresións de 5,5 cm.

Manter este ficheiro ao día cando cambien a estrutura, as fases ou os comandos.
