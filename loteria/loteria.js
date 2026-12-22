// Los premios de la Lotería de Navidad y del Niño, en vivo (22-dic-2026).
// Qué sorteo es lo dice `data-sorteo` en el <main>.
//
// No tiene datos propios: lee la tarjeta de la portada de la app (`avisos`),
// que reescriben las Edge Functions `loteria-navidad` y `loteria-nino` del
// repo de la app. Así la página y la app no pueden
// decir números distintos. Si cambia el texto de la tarjeta, cambiar `leer`.
(function (raiz) {
  'use strict';

  const SORTEOS = {
    navidad: {
      clave: 'loteria-navidad-2026',
      categorias: [['Gordo', 1], ['Segundo', 1], ['Tercero', 1], ['Cuartos', 2], ['Quintos', 8]],
      fin: '2026-12-22T15:15:00+01:00',
      antes: 'Aún no hay ningún premio confirmado. El sorteo empieza a las 9:00.',
      completo: 'Ya están los 13 premios grandes.',
      van: (n) => 'Van ' + n + ' de 13 premios grandes. Se actualiza solo.',
      final: (n) => n + ' de 13 premios confirmados.',
    },
    nino: {
      clave: 'nino-2027',
      // Los reintegros son de una cifra.
      categorias: [['Primero', 1], ['Segundo', 1], ['Tercero', 1], ['Reintegros', 3, /\b\d\b/g]],
      // Hasta entonces no hay nada que mirar.
      desde: '2027-01-06T12:00:00+01:00',
      fin: '2027-01-06T15:15:00+01:00',
      antes: 'El sorteo es el miércoles 6 de enero a las 12:00. Los números saldrán aquí solos.',
      completo: 'Ya están los tres premios grandes y los reintegros.',
      van: () => 'Van saliendo. Se actualiza solo.',
      final: () => 'Estos son los números confirmados.',
    },
  };

  // «Gordo: 79432» / «📍 Vendido en…» / «📍 23112: Vendido en…»
  function leer(cuerpo, sorteo) {
    const CATEGORIAS = SORTEOS[sorteo || 'navidad'].categorias;
    const premios = CATEGORIAS.map(() => ({ numeros: [], donde: [] }));
    let actual = null;
    String(cuerpo || '').split('\n').forEach((linea) => {
      const i = CATEGORIAS.findIndex(([n]) => linea.startsWith(n + ': '));
      if (i >= 0) {
        actual = premios[i];
        actual.numeros = (linea.match(CATEGORIAS[i][2] || /\b\d{5}\b/g) || []).slice(0, CATEGORIAS[i][1]);
      } else if (actual && linea.startsWith('📍 ')) {
        actual.donde.push(linea.slice(3).trim());
      }
    });
    return premios;
  }

  const cuantos = (premios) => premios.reduce((n, p) => n + p.numeros.length, 0);

  raiz.SeviLoteria = { leer, cuantos };
  if (typeof document === 'undefined') return;
  const estado = document.getElementById('lo-estado');
  if (!estado) return;

  const sorteo = document.getElementById('contenido').dataset.sorteo || 'navidad';
  const S = SORTEOS[sorteo];
  const total = S.categorias.reduce((n, c) => n + c[1], 0);
  const URL_AVISO = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/avisos?select=cuerpo&clave=eq.' + S.clave;
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const FIN = new Date(S.fin);
  let ultimo = '';
  let completo = false;

  function pintar(premios) {
    premios.forEach((p, i) => {
      document.querySelectorAll('[data-premio="' + (i + 1) + '"] .lo-numero').forEach((e, k) => {
        e.textContent = p.numeros[k] || (S.categorias[i][2] ? '·' : '·····');
        e.classList.toggle('lo-falta', !p.numeros[k]);
        if (p.numeros[k]) e.removeAttribute('aria-label');
        else e.setAttribute('aria-label', 'Sin confirmar');
      });
      const donde = document.querySelector('[data-premio="' + (i + 1) + '"] .lo-donde');
      donde.textContent = p.donde.join(' · ');
      donde.hidden = p.donde.length === 0;
    });
  }

  async function mirar() {
    if (document.hidden) return;
    try {
      const r = await fetch(URL_AVISO, { headers: { apikey: KEY }, cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const filas = await r.json();
      const premios = leer(filas[0] && filas[0].cuerpo, sorteo);
      const n = cuantos(premios);
      completo = n === total;
      pintar(premios);
      const texto = completo ? S.completo
        : new Date() > FIN ? S.final(n)
        : n === 0 ? S.antes
        : S.van(n);
      // Solo si cambia: el lector de pantalla lo lee cada vez que se escribe.
      if (texto !== ultimo) { estado.textContent = texto; ultimo = texto; }
    } catch (e) {
      ultimo = estado.textContent = 'No se han podido cargar los premios. Lo volvemos a intentar en un minuto.';
    }
  }

  // Días antes del sorteo no se pregunta cada minuto a la base de datos.
  const toca = () => !S.desde || new Date() >= new Date(S.desde);
  if (toca()) mirar(); else estado.textContent = S.antes;
  setInterval(() => { if (toca() && !completo && new Date() < FIN) mirar(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (toca()) mirar(); });
})(typeof window !== 'undefined' ? window : globalThis);
