// El cielo de Sevilla a esta hora, para la portada.
//
// Se carga sin `defer`, a propósito: deja puesta la clase del cielo antes del
// primer pintado, y así la portada no amanece de día y se hace de noche
// delante de quien la abre. No pide nada a nadie: la altura del sol se calcula
// (fórmulas de baja precisión de la NOAA, error de un par de minutos).
//
// Siempre es la hora de Sevilla, no la del aparato: quien la abra desde
// Buenos Aires ve la Giralda como está ahora mismo.
(function (raiz) {
  'use strict';

  var LAT = 37.3891, LON = -5.9845, RAD = Math.PI / 180, DIA = 86400000;

  // Declinación (rad) y ecuación del tiempo (min) para un instante.
  function sol(ms) {
    var n = ms / DIA + 2440587.5 - 2451545;
    var g = (357.529 + 0.98560028 * n) * RAD;
    var q = 280.459 + 0.98564736 * n;
    var l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    var e = 23.439 * RAD;
    var ar = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD;
    var eq = (((q - ar) % 360) + 540) % 360 - 180;
    return { decl: Math.asin(Math.sin(e) * Math.sin(l)), eq: eq * 4 };
  }

  // Milisegundos del mediodía solar del día (UTC) de ese instante.
  function mediodia(ms) {
    var cero = Math.floor(ms / DIA) * DIA;
    return cero + (720 - 4 * LON - sol(cero + DIA / 2).eq) * 60000;
  }

  // Altura del sol sobre el horizonte, en grados.
  function altura(ms) {
    var s = sol(ms);
    var h = (ms - mediodia(ms)) / DIA * 360 * RAD;
    return Math.asin(Math.sin(LAT * RAD) * Math.sin(s.decl) +
      Math.cos(LAT * RAD) * Math.cos(s.decl) * Math.cos(h)) / RAD;
  }

  // Salida y puesta del día de ese instante.
  function salidaYPuesta(ms) {
    var m = mediodia(ms), d = sol(m).decl;
    var c = (Math.sin(-0.833 * RAD) - Math.sin(LAT * RAD) * Math.sin(d)) /
      (Math.cos(LAT * RAD) * Math.cos(d));
    var medio = Math.acos(c) / RAD * 240000;
    return { salida: m - medio, puesta: m + medio };
  }

  function fase(ms) {
    var a = altura(ms), manana = ms < mediodia(ms);
    if (a < -8) return 'noche';
    if (a < 1) return manana ? 'alba' : 'ocaso';
    if (a < 9) return manana ? 'alba' : 'dorada';
    return 'dia';
  }

  // Lo iluminada que está la luna (0 a 1) y si crece.
  function luna(ms) {
    var p = (((ms - Date.UTC(2000, 0, 6, 18, 14)) / DIA / 29.530588853) % 1 + 1) % 1;
    return { luz: (1 - Math.cos(2 * Math.PI * p)) / 2, crece: p < 0.5 };
  }

  // Dónde va el sol en el dibujo: de 0 (sale) a 1 (se pone).
  function recorrido(ms) {
    var s = salidaYPuesta(ms);
    return Math.max(0, Math.min(1, (ms - s.salida) / (s.puesta - s.salida)));
  }

  raiz.SeviCielo = {
    altura: altura, salidaYPuesta: salidaYPuesta, fase: fase, luna: luna,
    recorrido: recorrido,
  };

  if (typeof document === 'undefined') return;
  // Solo en local, para ver cualquier momento sin esperar: `/?hora=19:30`.
  var prueba = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) &&
    /[?&]hora=(\d{1,2}):(\d{2})/.exec(location.search);
  function instante() {
    if (!prueba) return Date.now();
    var d = new Date();
    d.setHours(+prueba[1], +prueba[2], 0, 0);
    return d.getTime();
  }
  raiz.SeviCielo.instante = instante;

  function poner() {
    var ahora = instante(), r = recorrido(ahora), html = document.documentElement;
    html.setAttribute('data-cielo', fase(ahora));
    html.style.setProperty('--sol-x', r.toFixed(3));
    html.style.setProperty('--sol-y', Math.sin(Math.PI * r).toFixed(3));
  }
  poner();
  setInterval(poner, 60000);
})(typeof window !== 'undefined' ? window : globalThis);
