// «Atardecer» en Explorar (18-dic-2026): lo mismo que la tarjeta de la app
// (`atardecer_card.dart`), probada en el móvil con la +181.
//
// A qué hora se pone el sol hoy y si pinta bonito según las nubes de
// Open-Meteo a esa hora; al tocarla, una hoja con las nubes por capas y los
// tres miradores más cerca. Sale de tres horas antes de la puesta a veinte
// minutos después; fuera de esa ventana no se pinta nada.
//
// La regla, los textos y los miradores son COPIA de `lib/utils/atardecer.dart`
// y `lib/data/miradores_atardecer.dart`. `tool/atardecer.test.mjs` prueba los
// mismos casos que la app y, si está el repo de la app al lado, que la lista
// de miradores es la misma.
//
// Las horas: Open-Meteo devuelve la puesta en hora de Madrid sin zona
// («2026-12-17T18:07»). Con `utc_offset_seconds` se pasa a un instante, para
// que «en 25 min» salga bien aunque el navegador esté en otra zona.
(function () {
  'use strict';

  const CALIDADES = {
    bonito: ['Pinta bonito',
      'Nubes altas y el horizonte despejado: la receta de un cielo naranja.'],
    despejado: ['Cielo despejado',
      'Sin nubes que se tiñan: un atardecer limpio, de luz dorada.'],
    regular: ['Puede tener su momento',
      'Hay nubes, pero con huecos: puede colarse algo de color.'],
    nublado: ['Pinta nublado',
      'Nubes bajas o lluvia: el sol se esconderá antes de llegar al horizonte.'],
  };

  const ANTES_MS = 3 * 3600e3;
  const DESPUES_MS = 20 * 60e3;

  // [nombre, municipio, lat, lon]
  const MIRADORES = [
    ['Setas de Sevilla', 'Sevilla', 37.39313, -5.99181],
    ['Puente de Triana', 'Sevilla', 37.38633, -6.00239],
    ['Torre del Oro', 'Sevilla', 37.3824, -5.99632],
    ['Torre de los Perdigones', 'Sevilla', 37.40367, -5.99296],
    ['Puente del Alamillo', 'Sevilla', 37.41336, -5.99181],
    ['Mirador de Santa Brígida', 'Camas', 37.41155, -6.04158],
    ['Mirador del Carambolo', 'Camas', 37.39008, -6.03656],
    ['Mirador a Sevilla', 'Castilleja de Guzmán', 37.41101, -6.05464],
    ['Mirador de San Juan de Aznalfarache', 'San Juan de Aznalfarache', 37.36366, -6.02614],
    ['Mirador del Teatro Romano', 'Santiponce', 37.43972, -6.0392],
    ['Castillo de Alcalá de Guadaíra', 'Alcalá de Guadaíra', 37.33534, -5.85552],
    ['Mirador de los Molinos', 'Mairena del Alcor', 37.37048, -5.74634],
    ['Mirador Alcalde Juan Holgado Calderón', 'El Viso del Alcor', 37.38483, -5.72159],
    ['Mirador de La Puebla', 'La Puebla del Río', 37.2721, -6.05997],
    ['Mirador de las Canteras', 'Gerena', 37.53261, -6.1502],
    ['Mirador de la Peña', 'Lebrija', 36.92024, -6.07937],
    ['Mirador de la Gomera', 'Osuna', 37.12752, -5.13085],
    ['Castillo de Luna', 'La Puebla de Cazalla', 37.16882, -5.28562],
    ['Mirador del Cerro del Hierro', 'San Nicolás del Puerto', 37.95191, -5.6226],
  ].map(function (m) { return { nombre: m[0], municipio: m[1], lat: m[2], lon: m[3] }; });

  // --- Lo que se prueba sin navegador ------------------------------------

  function calificar(d) {
    if ((d.lluvia || 0) >= 0.3 || d.bajas >= 60) return 'nublado';
    const arriba = Math.max(d.medias, d.altas);
    if (d.bajas < 40 && arriba >= 25 && arriba <= 85) return 'bonito';
    if (d.bajas < 20 && arriba < 25) return 'despejado';
    return 'regular';
  }

  function aLaVista(puestaMs, ahoraMs) {
    return ahoraMs >= puestaMs - ANTES_MS && ahoraMs <= puestaMs + DESPUES_MS;
  }

  // «en 1 h 20 min», «en 25 min», «ahora», «hace 10 min». Minutos enteros
  // hacia cero, como `Duration.inMinutes`.
  function cuantoFalta(puestaMs, ahoraMs) {
    const minutos = Math.trunc((puestaMs - ahoraMs) / 60e3);
    if (Math.abs(minutos) < 3) return 'ahora';
    if (minutos < 0) return 'hace ' + (-minutos) + ' min';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    if (h === 0) return 'en ' + m + ' min';
    if (m === 0) return 'en ' + h + ' h';
    return 'en ' + h + ' h ' + m + ' min';
  }

  // «2026-12-17T18:07» en la zona de la respuesta → milisegundos.
  function instante(texto, offsetSeg) {
    const p = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(texto || '');
    if (!p) return NaN;
    return Date.UTC(+p[1], +p[2] - 1, +p[3], +p[4], +p[5]) - (offsetSeg || 0) * 1000;
  }

  // La respuesta de Open-Meteo, con las nubes de la hora en punto más
  // cercana a la puesta, como `datosAtardecerDesdeJson`.
  function desdeJson(data) {
    const daily = data && data.daily;
    const hourly = data && data.hourly;
    const puestas = daily && daily.sunset;
    if (!puestas || !puestas.length || !hourly || !hourly.time) return null;
    const off = data.utc_offset_seconds || 0;
    const puesta = instante(puestas[0], off);
    if (isNaN(puesta)) return null;
    let mejor = -1;
    let menor = Infinity;
    hourly.time.forEach(function (t, i) {
      const d = Math.abs(instante(t, off) - puesta);
      if (d < menor) { menor = d; mejor = i; }
    });
    if (mejor < 0) return null;
    const nubes = function (k) {
      const v = hourly[k] && hourly[k][mejor];
      return v == null ? 0 : Math.round(v);
    };
    const lluvia = hourly.precipitation && hourly.precipitation[mejor];
    return {
      puesta: puesta,
      hora: puestas[0].slice(11, 16),
      bajas: nubes('cloud_cover_low'),
      medias: nubes('cloud_cover_mid'),
      altas: nubes('cloud_cover_high'),
      lluvia: lluvia == null ? 0 : lluvia,
    };
  }

  // La distancia sobre la esfera, la misma cuenta que Geolocator.
  function metros(lat1, lon1, lat2, lon2) {
    const R = 6378137;
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  // Los tres más cerca, hasta 40 km: más allá ya no es un plan para esta tarde.
  function miradoresCerca(lat, lon, cuantos, maxMetros) {
    cuantos = cuantos || 3;
    maxMetros = maxMetros || 40000;
    return MIRADORES
      .map(function (m) { return { mirador: m, metros: metros(lat, lon, m.lat, m.lon) }; })
      .sort(function (a, b) { return a.metros - b.metros; })
      .filter(function (e) { return e.metros <= maxMetros; })
      .slice(0, cuantos);
  }

  const api = {
    CALIDADES: CALIDADES, MIRADORES: MIRADORES, calificar: calificar,
    aLaVista: aLaVista, cuantoFalta: cuantoFalta, desdeJson: desdeJson,
    miradoresCerca: miradoresCerca,
  };
  (typeof window !== 'undefined' ? window : globalThis).SeviAtardecer = api;

  if (typeof document === 'undefined') return;

  // --- En la página ------------------------------------------------------

  const L = window.sevitimeLugares;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // El sol medio hundido en el horizonte (el `wb_twilight` de la app).
  function icono(tamano) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', tamano);
    s.setAttribute('height', tamano);
    s.setAttribute('aria-hidden', 'true');
    function add(nombre, at) {
      const n = document.createElementNS(ns, nombre);
      Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); });
      s.appendChild(n);
    }
    add('path', { d: 'M6.5 17a5.5 5.5 0 0 1 11 0z', fill: 'currentColor' });
    add('line', { x1: 2.5, y1: 19.5, x2: 21.5, y2: 19.5, stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' });
    [-90, -135, -45, -180, 0].forEach(function (g) {
      const a = g * Math.PI / 180;
      add('line', {
        x1: (12 + Math.cos(a) * 7.6).toFixed(2), y1: (17 + Math.sin(a) * 7.6).toFixed(2),
        x2: (12 + Math.cos(a) * 9.8).toFixed(2), y2: (17 + Math.sin(a) * 9.8).toFixed(2),
        stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round',
      });
    });
    return s;
  }

  function horaEnMadrid(ms) {
    return Number(new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid', hour: 'numeric', hourCycle: 'h23',
    }).format(new Date(ms)));
  }

  async function dondeEstas() {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return null;
      const p = await navigator.permissions.query({ name: 'geolocation' });
      if (p.state !== 'granted') return null;
      return await new Promise(function (listo) {
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            // Para el cielo basta con acertar la comarca; un PC sin GPS puede
            // dar la ciudad del proveedor.
            listo(pos.coords.accuracy <= 20000
              ? { lat: pos.coords.latitude, lon: pos.coords.longitude } : null);
          },
          function () { listo(null); },
          { timeout: 5000, maximumAge: 300000 }
        );
      });
    } catch (_) { return null; }
  }

  async function pedir(punto) {
    // Redondeado a unos 5 km, como la app: las nubes no cambian de calle.
    const r = function (v) { return (Math.round(v * 20) / 20).toFixed(2); };
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + r(punto.lat) +
      '&longitude=' + r(punto.lon) +
      '&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation' +
      '&daily=sunset&forecast_days=1&timezone=Europe%2FMadrid';
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return desdeJson(await res.json());
  }

  function textos(d, ahora) {
    const falta = cuantoFalta(d.puesta, ahora);
    const yaSePuso = d.puesta < ahora && falta !== 'ahora';
    return { falta: falta, yaSePuso: yaSePuso };
  }

  function pintarTarjeta(boton, d) {
    const ahora = Date.now();
    const c = calificar(d);
    const t = textos(d, ahora);
    const titulo = t.yaSePuso ? 'El sol se ha puesto a las ' + d.hora : 'Atardecer a las ' + d.hora;
    const cola = t.yaSePuso ? '' : (t.falta === 'ahora' ? ' · ahora mismo' : ' · ' + t.falta);
    const detalle = t.yaSePuso
      ? 'Quedan unos minutos de color en el cielo. Toca para ver dónde verlo.'
      : CALIDADES[c][1];

    boton.textContent = '';
    const azulejo = el('span', 'atardecer-azulejo');
    azulejo.appendChild(icono(22));
    const cuerpo = el('span', 'atardecer-cuerpo');
    cuerpo.appendChild(el('span', 'atardecer-titulo', titulo));
    const linea = el('span', 'atardecer-linea');
    linea.appendChild(el('strong', 'atardecer-calidad atardecer-' + c, CALIDADES[c][0]));
    linea.appendChild(document.createTextNode(cola));
    cuerpo.appendChild(linea);
    cuerpo.appendChild(el('span', 'atardecer-detalle', detalle));
    boton.append(azulejo, cuerpo);
  }

  function abrirHoja(d, punto, volverA) {
    const ahora = Date.now();
    const c = calificar(d);
    const t = textos(d, ahora);

    const fondo = el('div', 'hoja-fondo');
    const hoja = el('div', 'hoja hoja-atardecer');
    hoja.setAttribute('role', 'dialog');
    hoja.setAttribute('aria-modal', 'true');
    hoja.setAttribute('aria-labelledby', 'atardecer-hora');
    hoja.tabIndex = -1;

    const cab = el('div', 'atardecer-cabecera');
    const sol = icono(96);
    sol.setAttribute('class', 'atardecer-sol');
    cab.appendChild(sol);
    const h = el('h2', null);
    h.id = 'atardecer-hora';
    h.append(
      el('span', 'atardecer-antes', t.yaSePuso ? 'El sol se ha puesto a las' : 'Hoy el sol se pone a las'),
      el('span', 'atardecer-grande', d.hora)
    );
    cab.appendChild(h);
    const chapas = el('div', 'atardecer-chapas');
    chapas.appendChild(el('span', 'atardecer-chapa', CALIDADES[c][0]));
    if (!t.yaSePuso) {
      chapas.appendChild(el('span', 'atardecer-chapa tenue',
        t.falta === 'ahora' ? 'Ahora mismo' : t.falta[0].toUpperCase() + t.falta.slice(1)));
    }
    cab.appendChild(chapas);
    hoja.appendChild(cab);

    hoja.appendChild(el('p', 'atardecer-explica', CALIDADES[c][1]));

    // Las tres capas: es el porqué del pronóstico, y quien lo lee aprende a
    // mirar el cielo.
    const nubes = el('div', 'atardecer-nubes');
    nubes.setAttribute('role', 'img');
    nubes.setAttribute('aria-label', 'Nubes a la hora de la puesta: altas ' + d.altas +
      ' por ciento, medias ' + d.medias + ', bajas ' + d.bajas + '.');
    [['Altas', d.altas, 'se tiñen'], ['Medias', d.medias, 'se tiñen'], ['Bajas', d.bajas, 'tapan el sol']]
      .forEach(function (capa) {
        const f = el('div', 'atardecer-capa');
        f.setAttribute('aria-hidden', 'true');
        const n = el('span', 'atardecer-capa-nombre');
        n.append(el('strong', null, capa[0]), el('span', null, capa[2]));
        const barra = el('span', 'atardecer-barra');
        const lleno = el('span', null);
        lleno.style.width = Math.max(0, Math.min(100, capa[1])) + '%';
        barra.appendChild(lleno);
        f.append(n, barra, el('span', 'atardecer-capa-valor', capa[1] + ' %'));
        nubes.appendChild(f);
      });
    hoja.appendChild(nubes);

    const mejor = new Date(d.puesta - 30 * 60e3);
    const mejorHora = new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(mejor);
    hoja.appendChild(el('p', 'atardecer-dato',
      'La mejor luz, la media hora de antes: desde las ' + mejorHora + '.'));

    const cerca = miradoresCerca(punto.lat, punto.lon);
    if (cerca.length) {
      hoja.appendChild(el('h3', 'atardecer-subtitulo', 'Dónde verlo cerca'));
      const lista = el('ul', 'atardecer-miradores');
      cerca.forEach(function (e) {
        const li = el('li');
        const a = el('a', 'atardecer-mirador');
        a.href = '/lugar/?k=' + encodeURIComponent(L.claveDe(e.mirador.lat, e.mirador.lon));
        const txt = el('span', 'atardecer-mirador-texto');
        txt.append(
          el('strong', null, e.mirador.nombre),
          el('span', null, e.mirador.municipio + ' · ' + L.formatDist(e.metros))
        );
        a.append(txt, el('span', 'atardecer-mirador-flecha', '›'));
        a.querySelector('.atardecer-mirador-flecha').setAttribute('aria-hidden', 'true');
        li.appendChild(a);
        lista.appendChild(li);
      });
      hoja.appendChild(lista);
    }

    const pie = el('p', 'atardecer-pie');
    const om = el('a', null, 'Open-Meteo');
    om.href = 'https://open-meteo.com/';
    om.rel = 'noopener';
    om.target = '_blank';
    pie.append(document.createTextNode('Es una previsión de nubes: el cielo manda. Datos de '), om,
      document.createTextNode(' (CC BY 4.0).'));
    hoja.appendChild(pie);

    const cerrarBtn = el('button', 'hoja-cancelar', 'Cerrar');
    cerrarBtn.type = 'button';
    hoja.appendChild(cerrarBtn);

    function cerrar() {
      fondo.remove();
      document.documentElement.classList.remove('hoja-abierta');
      document.removeEventListener('keydown', tecla);
      if (volverA) volverA.focus();
    }
    function tecla(e) { if (e.key === 'Escape') cerrar(); }
    cerrarBtn.addEventListener('click', cerrar);
    fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });
    document.addEventListener('keydown', tecla);

    fondo.appendChild(hoja);
    document.body.appendChild(fondo);
    document.documentElement.classList.add('hoja-abierta');
    hoja.focus();
  }

  let temporizador = null;
  function volverEn(ms, donde) {
    clearTimeout(temporizador);
    if (ms > 0 && ms < 12 * 3600e3) temporizador = setTimeout(function () { iniciar(donde); }, ms + 5000);
  }

  // El hueco puede traer su silueta desde el HTML: se vacía al pintar y en
  // cada salida, nunca antes, o la página saltaría dos veces.
  async function iniciar(donde) {
    const ahora = Date.now();
    // En Sevilla el sol no se pone antes de las 18:00 ni en diciembre: antes
    // de las 14:00 no hay nada que pedir.
    if (horaEnMadrid(ahora) < 14) {
      donde.textContent = '';
      const falta = (14 - horaEnMadrid(ahora)) * 3600e3 - (ahora % 3600e3);
      volverEn(falta, donde);
      return;
    }
    const punto = (await dondeEstas()) || { lat: L.SEVILLA.lat, lon: L.SEVILLA.lon };
    let d = null;
    try { d = await pedir(punto); } catch (_) { donde.textContent = ''; return; }
    if (!d) { donde.textContent = ''; return; }
    if (Date.now() < d.puesta - ANTES_MS) { donde.textContent = ''; volverEn(d.puesta - ANTES_MS - Date.now(), donde); return; }
    if (!aLaVista(d.puesta, Date.now())) { donde.textContent = ''; return; }

    const boton = el('button', 'atardecer');
    boton.type = 'button';
    boton.setAttribute('aria-haspopup', 'dialog');
    pintarTarjeta(boton, d);
    boton.addEventListener('click', function () { abrirHoja(d, punto, boton); });
    donde.textContent = '';
    donde.appendChild(boton);

    // «en 25 min» se pone al día cada minuto; al acabar la ventana, se va.
    const reloj = setInterval(function () {
      if (!aLaVista(d.puesta, Date.now())) { clearInterval(reloj); donde.textContent = ''; return; }
      pintarTarjeta(boton, d);
    }, 60e3);
  }

  function arrancar() {
    const donde = document.getElementById('hueco-atardecer');
    if (donde && L) iniciar(donde);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
