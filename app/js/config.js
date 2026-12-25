// Obxectivos do protocolo. Fonte: ERC Guidelines 2025, Adult Basic Life Support
// (Resuscitation 215, 2025, 110771), agás o marcado como «criterio propio».
export const OBX = {
  profMin: 0.05, profMax: 0.06,      // m
  ritmoMin: 100, ritmoMax: 120,      // compresións/min
  compresions: 30, ventilacions: 2,
  insuflacion: 1.0,                  // s, «arredor de 1 s»
  pausaMax: 10,                      // s, para dar as dúas ventilacións
  respiracionMax: 10,                // s, para valorar a respiración
  fraccionMin: 0.6,                  // tempo comprimindo / tempo de RCP

  // Criterios propios: axústaos ao teu nivel de esixencia.
  tolProf: 0.003,                    // marxe polo erro de seguimento das gafas
  tolRecuo: 0.010,                   // m que poden quedar sen recuperar
  tolPosicion: 0.05,                 // m desde o centro do peito
  insufMin: 0.7, insufMax: 1.5,      // s que se dan por válidos
  reanudarMax: 5,                    // s entre a descarga e a primeira compresión
  tolParche: 0.07,                   // m entre o parche e a súa posición
  imanParche: 0.11,                  // no modo guiado, m aos que o parche se axusta só
};

export const TEMPOS = {
  ciclosAntesDEA: 2,
  maxAntesDEA: 75,                   // s: o DEA chega aínda que non se ventile
  rcpTrasDescarga: { completa: 120, curta: 45 },
  analise: 5, carga: 4,
};

export const METRONOMO = 110;
