// Si un evento es un plan para ir con niños. La misma regla que
// lib/utils/para_ninos.dart en la app (el test lo comprueba): «Infantil»
// es la categoría con que entra la agenda infantil de la Junta, y para el
// resto se mira el texto con palabras que solo se usan para niños.
(function (raiz) {
  'use strict';

  const SI = new RegExp(
    String.raw`\binfantil(es)?\b` +
    String.raw`|\bpara (los )?(ninos|ninas|peques|pequenos|toda la familia)\b` +
    String.raw`|\bninos y ninas\b|\bcon (tus |los )?(ninos|peques|hijos)\b` +
    String.raw`|\ben familia\b|\b(publico|plan(es)?|actividad(es)?|espectaculo|concierto|taller(es)?) famili(ar|ares)\b` +
    String.raw`|\btodos los publicos\b|\bpeques\b` +
    String.raw`|\btiteres?\b|\bmarionetas?\b|\bcuentacuentos\b|\bhora del cuento\b|\bcantajuego\b` +
    String.raw`|\bpapa noel\b|\bcartero real\b|\breyes magos\b|\bcabalgata\b` +
    String.raw`|\bbelen(es)? viviente(s)?\b|\bpista de hielo\b|\b[gy]incanas?\b`,
  );

  const NO_ES = new RegExp(
    String.raw`\bescolar(es)?\b|\bcolegios\b|\bpara adultos\b|\bmayores de 1[68]\b` +
    String.raw`|\+1[68]\b|no recomendad[oa] para menores`,
  );

  // Como `_normal` de la app: minúsculas y vocales sin tilde. La «ñ» se
  // queda como «n» al quitar la tilde, que es lo que espera la regla.
  const normal = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function esParaNinos(e) {
    const texto = normal((e.nombre || '') + ' ' + (e.descripcion || ''));
    if (NO_ES.test(texto)) return false;
    if (normal(e.categoria) === 'infantil') return true;
    return SI.test(texto);
  }

  raiz.SeviNinos = { esParaNinos, SI, NO_ES };
})(typeof window !== 'undefined' ? window : globalThis);
