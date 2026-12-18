// «Tu parada» en Explorar (19-dic-2026): cuándo salen los próximos de la
// parada que se ha marcado con la estrella en `/transporte/`, sin tocar nada.
// Como `tu_parada_card.dart` en la app. Sin ninguna marcada no se pide ni se
// pinta nada.
(function () {
  'use strict';

  const S = window.SeviParadas;
  const L = window.sevitimeLugares;
  const hueco = document.getElementById('hueco-parada');
  if (!S || !L || !hueco || !S.favoritas().length) return;

  let paradas = null;
  let punto = null;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // El hueco, para que al llegar los minutos no empujen lo de abajo.
  const espera = el('div', 'hueso tu-parada-espera');
  espera.setAttribute('aria-hidden', 'true');
  hueco.appendChild(espera);

  function pintar() {
    if (!paradas) return;
    const ahora = S.ahoraEnSevilla();
    const p = S.paraLaPortada(paradas, punto, L.metros);
    hueco.textContent = '';
    if (!p) return;

    const a = el('a', 'tu-parada');
    a.href = '/transporte/#tus-paradas';
    const cab = el('div', 'tu-parada-cab');
    const estrella = el('span', 'tu-parada-estrella', '★');
    estrella.setAttribute('aria-hidden', 'true');
    cab.append(estrella, el('strong', 'tu-parada-nombre', p.nombre));
    const m = punto ? L.metros(punto, p) : Infinity;
    if (m < S.CERCA_M) {
      const min = Math.max(1, Math.ceil(m / 80));
      cab.appendChild(el('span', 'tu-parada-dist',
        min <= 20 ? min + ' min a pie' : 'A ' + L.formatDist(m)));
    }
    a.appendChild(cab);

    const lineas = p.lineas
      .map(function (l) {
        return Object.assign({}, l, {
          salen: l.salen.filter(function (s) { return s >= ahora.min - 1; }),
        });
      })
      .filter(function (l) { return l.salen.length; })
      .sort(function (x, y) { return x.salen[0] - y.salen[0]; })
      .slice(0, 2);
    if (lineas.length) lineas.forEach(function (l) { a.appendChild(S.filaLinea(l, ahora)); });
    else {
      a.appendChild(el('span', 'tu-parada-nada', p.op === 'ctat'
        ? 'Sin salidas en la próxima hora' : 'Sin salidas en la próxima hora y media'));
    }
    hueco.appendChild(a);
  }

  async function cargar() {
    const hoy = S.ahoraEnSevilla();
    paradas = await S.misParadas(hoy).catch(function () { return []; });
    pintar();
  }

  // Los minutos se rehacen cada 30 s, y cada dos minutos se recalcula todo.
  // Con la pestaña escondida, nada; al volver, lo de ahora.
  let vueltas = 0;
  setInterval(function () {
    if (document.hidden) return;
    if (++vueltas % 4 === 0) cargar(); else pintar();
  }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) cargar();
  });
  // La ubicación la pide `explorar.js`, aquí no se pregunta nada.
  document.addEventListener('sevi:ubicacion', function (e) {
    punto = e.detail;
    pintar();
  });
  cargar();
})();
