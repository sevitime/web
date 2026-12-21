// Los premios de la Lotería de Navidad, en vivo (22-dic-2026).
//
// No tiene datos propios: lee la tarjeta de la portada de la app (`avisos`,
// clave loteria-navidad-<año>), que reescribe la Edge Function
// `loteria-navidad` del repo de la app. Así la página y la app no pueden
// decir números distintos. Si cambia el texto de la tarjeta, cambiar `leer`.
(function (raiz) {
  'use strict';

  const CLAVE = 'loteria-navidad-2026';
  const CATEGORIAS = [['Gordo', 1], ['Segundo', 1], ['Tercero', 1], ['Cuartos', 2], ['Quintos', 8]];

  // «Gordo: 79432» / «📍 Vendido en…» / «📍 23112: Vendido en…»
  function leer(cuerpo) {
    const premios = CATEGORIAS.map(() => ({ numeros: [], donde: [] }));
    let actual = null;
    String(cuerpo || '').split('\n').forEach((linea) => {
      const i = CATEGORIAS.findIndex(([n]) => linea.startsWith(n + ': '));
      if (i >= 0) {
        actual = premios[i];
        actual.numeros = (linea.match(/\b\d{5}\b/g) || []).slice(0, CATEGORIAS[i][1]);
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

  const URL_AVISO = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/avisos?select=cuerpo&clave=eq.' + CLAVE;
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const FIN = new Date('2026-12-22T15:15:00+01:00');
  let ultimo = '';
  let completo = false;

  function pintar(premios) {
    premios.forEach((p, i) => {
      document.querySelectorAll('[data-premio="' + (i + 1) + '"] .lo-numero').forEach((e, k) => {
        e.textContent = p.numeros[k] || '·····';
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
      const premios = leer(filas[0] && filas[0].cuerpo);
      const n = cuantos(premios);
      completo = n === 13;
      pintar(premios);
      const texto = completo ? 'Ya están los 13 premios grandes.'
        : new Date() > FIN ? n + ' de 13 premios confirmados.'
        : n === 0 ? 'Aún no hay ningún premio confirmado. El sorteo empieza a las 9:00.'
        : 'Van ' + n + ' de 13 premios grandes. Se actualiza solo.';
      // Solo si cambia: el lector de pantalla lo lee cada vez que se escribe.
      if (texto !== ultimo) { estado.textContent = texto; ultimo = texto; }
    } catch (e) {
      ultimo = estado.textContent = 'No se han podido cargar los premios. Lo volvemos a intentar en un minuto.';
    }
  }

  mirar();
  setInterval(() => { if (!completo && new Date() < FIN) mirar(); }, 60000);
  document.addEventListener('visibilitychange', mirar);
})(typeof window !== 'undefined' ? window : globalThis);
