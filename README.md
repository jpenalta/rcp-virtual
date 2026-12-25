# Simulador de RCP con DEA para Meta Quest 2

Aplicación WebXR en galego para practicar o soporte vital básico con desfibrilador (un reanimador, vítima adulta), pensada para FP sanitaria.

**Usala xa:** https://jpenalta.github.io/rcp-virtual/ (nas gafas ou no ordenador)

Cada `git push` a `main` publica a nova versión automaticamente.

## Poñela en marcha en local

1. No ordenador: `python3 servidor.py`
2. Nas Quest 2, na mesma wifi, abre o Navegador e entra no enderezo que aparece no terminal (`https://…:8443`).
3. O certificado é propio, así que sae un aviso: **Avanzado → Continuar**. Só pasa a primeira vez.
4. Preme **Entrar en realidade virtual** e acepta o permiso de seguimento das mans.

Tamén se proba sen gafas, en `https://localhost:8443`, con **Probar no ordenador**.

## Modos

| Opción | Que fai |
|---|---|
| No aire | Practica secuencia e ritmo. A profundidade é só orientativa: non hai resistencia. |
| Con manequín ou coxín | Dous puntos (peito e fronte) sitúan a vítima virtual sobre a real. |
| Guiado | Indica cada paso, metrónomo a 110/min e corrección ao momento. |
| Exame | Sen axudas. Rexistra a orde dos pasos e os erros. |

### Con manequín

- Calibra coa mesma postura e o mesmo agarre cos que vas comprimir.
- Coas mans superpostas, as cámaras poden perder o seguimento. Se pasa, suxeita un mando ao dorso da man de arriba ou ao pulso cunha cinta: mídese o desprazamento, así que non importa onde vaia exactamente.
- Para ventilar, achega a cara á máscara e volve afastala por cada insuflación. As gafas non miden o aire: neste caso contan 1 s sempre. Con man e gatillo si se mide a duración.
- Deixa espazo libre e que alguén vixíe a quen leva as gafas.

## Protocolo e puntuación

Os obxectivos proceden de *ERC Guidelines 2025, Adult Basic Life Support* (Resuscitation 215, 2025, 110771). Os 10 s para valorar a respiración proceden do folleto para a poboación xeral do ERC 2025.

A puntuación sobre 100 e as marxes de tolerancia son **criterio propio**, non unha escala oficial. Cámbianse en `app/js/avaliacion.js` e `app/js/config.js`.

Os resultados gárdanse só no navegador de cada dispositivo e expórtanse a CSV.

## Código

- `config.js`: obxectivos, marxes e tempos
- `compresions.js`: detección de compresións
- `avaliacion.js`: medidas e puntuación
- `protocolo.js`: desenvolvemento do caso
- `vitima.js`, `escena.js`, `ui.js`: modelos 3D e paneis
- `entrada.js`: mandos, mans, rato e teclado
- `son.js`, `historial.js`: son e resultados

Probas da lóxica: `https://localhost:8443/probas/probas.html`

Locucións: feitas con Celtia, a voz galega do [Proxecto Nós](https://huggingface.co/proxectonos/Nos_TTS-celtia-vits-graphemes) (licenza Apache 2.0). Se cambias unha frase de `protocolo.js`, volve xeralas con `ferramentas/xera_voz.py`.

Usa [Three.js](https://threejs.org) 0.188 (licenza MIT), incluída en `app/vendor`.

**Ferramenta de adestramento: non substitúe un curso con instrutor nin un manequín homologado.**
