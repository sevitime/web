// La campana: lo que pasa estos días en la ciudad, igual para todos. Son las
// filas vigentes de `avisos`, las mismas tarjetas que en la app
// (`campana_screen.dart` y `avisos_service.dart`).
//
// En `/ahora/` pinta la lista; en `/explorar/` solo pone el número en la
// campana de la cabecera (`nav.js`), que se quita al verlas. Lo visto se queda
// en este navegador.
(function (raiz) {
  'use strict';

  const URL_AVISOS = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/avisos';
  const CLAVE = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const VISTOS = 'sevi-avisos-vistos';

  // Las rutas de la app que aquí se llaman de otra manera. Las demás solo
  // llevan una barra al final. Lo que la web no tiene se queda sin botón.
  const PAGINAS = {
    '/transporte': '/transporte/', '/eventos': '/eventos/', '/noticias': '/noticias/',
    '/rutas': '/rutas/', '/cabalgata': '/cabalgata/', '/cronologia': '/cronologia/',
    '/farmacias-guardia': '/farmacias-de-guardia/', '/gasolineras': '/gasolineras/',
    '/en-vivo': '/mapa/?vivo=1',
    '/gratis': '/gratis-hoy/', '/tiendas-festivos': '/tiendas-festivos/',
    '/especial/nino-2027': '/loteria-nino/',
  };

  // `DestinoDeTarjeta.desde`: una pantalla conocida o una dirección https.
  function destino(enlace) {
    const e = String(enlace || '').trim();
    if (Object.prototype.hasOwnProperty.call(PAGINAS, e)) return PAGINAS[e];
    try {
      const u = new URL(e);
      if (u.protocol !== 'https:') return null;
      return u.hostname === 'sevitime.com' ? u.pathname + u.search + u.hash : u.href;
    } catch (_) { return null; }
  }

  // `avisosParaCampana`: sin las caducadas y los avisos (sin icono) delante.
  function ordenar(filas, ahora) {
    const quedan = filas.filter((a) => new Date(a.hasta) > ahora);
    const temporada = (a) => Boolean(String(a.icono || '').trim());
    return quedan.filter((a) => !temporada(a)).concat(quedan.filter(temporada));
  }

  raiz.SeviCampana = { ordenar, destino };
  if (typeof document === 'undefined') return;

  function vistos() {
    try { return JSON.parse(localStorage.getItem(VISTOS)) || []; } catch (_) { return []; }
  }

  function pedir() {
    const url = URL_AVISOS + '?select=id,titulo,cuerpo,hasta,icono,enlace,boton' +
      '&hasta=gt.' + new Date().toISOString() + '&order=creado.desc&limit=10';
    return fetch(url, { headers: { apikey: CLAVE, Authorization: 'Bearer ' + CLAVE } })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((filas) => ordenar(filas, new Date()));
  }

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  function tarjeta(a) {
    const icono = String(a.icono || '').trim();
    const li = el('li', 'ah-tarjeta' + (icono ? ' temporada' : ''));
    const marca = el('span', 'ah-icono', icono || '⚠️');
    marca.setAttribute('aria-hidden', 'true');
    const cuerpo = el('div', 'ah-cuerpo');
    // El emoji ya va al lado: que no salga dos veces si el título lo repite.
    const titulo = icono && a.titulo.startsWith(icono) ? a.titulo.slice(icono.length).trim() : a.titulo;
    cuerpo.append(el('h2', '', titulo), el('p', '', a.cuerpo));
    const lleva = destino(a.enlace);
    if (lleva) {
      const enlace = el('a', 'ah-boton', String(a.boton || '').trim() || 'Ver más');
      enlace.href = lleva;
      if (lleva[0] !== '/') enlace.rel = 'noopener';
      cuerpo.appendChild(enlace);
    }
    li.append(marca, cuerpo);
    return li;
  }

  const lista = document.getElementById('ahora-lista');
  if (lista) {
    const estado = document.getElementById('ahora-estado');
    pedir().then((avisos) => {
      lista.textContent = '';
      avisos.forEach((a) => lista.appendChild(tarjeta(a)));
      estado.hidden = avisos.length > 0;
      document.getElementById('ahora-vacio').hidden = avisos.length > 0;
      estado.textContent = '';
      // Verlas aquí ya cuenta: el número de la campana se quita.
      try { localStorage.setItem(VISTOS, JSON.stringify(avisos.map((a) => a.id))); } catch (_) { /* nada */ }
    }).catch(() => {
      lista.textContent = '';
      estado.textContent = 'No se han podido cargar los avisos. Recarga dentro de un momento.';
    });
    return;
  }

  const campana = document.getElementById('cabecera-campana');
  if (!campana) return;
  pedir().then((avisos) => {
    const ya = vistos();
    const n = avisos.filter((a) => !ya.includes(a.id)).length;
    if (!n) return;
    const numero = el('span', 'cabecera-numero', String(n));
    numero.setAttribute('aria-hidden', 'true');
    campana.appendChild(numero);
    campana.setAttribute('aria-label', 'Ahora en Sevilla, ' + n + ' sin ver');
  }).catch(() => { /* la campana se queda sin número */ });
}(typeof window === 'undefined' ? globalThis : window));
