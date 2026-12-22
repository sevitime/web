// Transporte: la parada, la estación y la bici que tienes al lado.
//
// Desde el 19-dic-2026 dice también **cuándo** sale cada cosa, como la app:
//
//  * **Tussam, metro y Cercanías**: la foto diaria de horarios que ya usa la
//    app (`paradas.js`). Es horario, no directo. Si no se puede leer, las
//    paradas salen de las capas públicas de ArcGIS del Ayuntamiento, con sus
//    líneas pero sin horas, que es lo que había antes.
//  * **Interurbanos**: el Consorcio, que da lo que sale en la próxima hora.
//  * **Sevici**: CityBikes, con las bicis y los anclajes libres.
//
// Cada parada se puede marcar con la estrella: queda la primera aquí (sin
// tener que dar la ubicación) y sale en `/explorar/`.
//
// Esta página **sí pide la ubicación**, y es la única que lo hace al entrar
// si ya está concedida: sin ella no hay nada que enseñar, porque todo es «lo
// que tengo cerca». Los tres servicios reciben tu posición aproximada para
// buscar, y eso está dicho en la política de privacidad.
//
(function () {
  'use strict';

  const S = window.SeviParadas;
  const ARCGIS = 'https://services1.arcgis.com/hcmP7kr0Cx3AcTJk/arcgis/rest/services';
  const RADIO_M = 700;
  const MAX_POR_SECCION = 5;

  const COLOR_METRO = '#0D6928';
  const COLOR_RENFE = '#7A1FA2';
  const COLOR_CTAN = '#E35205';
  // El Consorcio sirve TODA su lista de paradas de una vez (1.147, 255 KB).
  // Igual que la app (`ctat_service.dart`), se baja una vez, se guarda y se
  // filtra en local. Siete días: las paradas interurbanas no se mueven.
  const CTAN = 'https://api.ctan.es/v1/Consorcios/1';
  const CTAN_CACHE = 'sevi-ctan-paradas-v1';
  const CTAN_DIAS = 7;
  // Más lejos que los 700 m del resto a propósito: una parada interurbana
  // sirve a un pueblo entero y nadie espera tenerla en la puerta. Es el
  // mismo radio que usa la app.
  const CTAN_RADIO_M = 3000;
  const CTAN_MAX = 3;
  const COLOR_SEVICI = '#BE0000';

  const estado = document.getElementById('estado');
  const caja = document.getElementById('ubicacion-caja');
  const secciones = document.getElementById('secciones');
  const tuyas = document.getElementById('tus-paradas');
  const pista = document.getElementById('pista-estrella');

  let punto = null;
  let cerca = null;   // lo último que se ha buscado, para repintar sin red
  let mias = [];
  // Las paradas con todas sus líneas a la vista: repintar los minutos no
  // puede cerrarlas.
  const abiertas = new Set();

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // Haversine, los mismos metros que mide la app.
  function metros(a, b) {
    const R = 6371000;
    const dLat = (b.lat - a.lat) * Math.PI / 180;
    const dLon = (b.lon - a.lon) * Math.PI / 180;
    const x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }

  function distanciaTexto(m) {
    return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  function pedir(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  // --- Tussam, metro y Cercanías, de la foto de horarios --------------------

  const CERCANIAS_RADIO_M = 3000;

  function deLaFoto(f, punto, ahora, vale, radio, cuantas) {
    return f.paradas
      .filter(function (p) { return vale(p.op); })
      .map(function (p) { return { p: p, m: metros(punto, p) }; })
      .filter(function (x) { return x.m <= radio; })
      .sort(function (a, b) { return a.m - b.m; })
      .slice(0, cuantas)
      // El horario, solo de las que se van a enseñar.
      .map(function (x) {
        return {
          id: x.p.id, nombre: x.p.nombre, lat: x.p.lat, lon: x.p.lon, m: x.m,
          op: S.opDeParada(f, x.p), lineas: S.lineasDe(f, x.p, ahora), conHorario: true,
        };
      });
  }

  async function urbanas(punto, ahora) {
    const f = await S.foto(ahora);
    if (f && f.dias[ahora.fecha]) {
      const es = function (op) { return function (x) { return x === op; }; };
      return {
        tussam: deLaFoto(f, punto, ahora, es('tussam'), RADIO_M, MAX_POR_SECCION),
        metro: deLaFoto(f, punto, ahora, es('metro'), Infinity, 3),
        renfe: deLaFoto(f, punto, ahora, es('renfe'), CERCANIAS_RADIO_M, 2),
      };
    }
    const r = await Promise.all([
      tussamSinHoras(punto).catch(function () { return []; }),
      metroSinHoras(punto).catch(function () { return []; }),
    ]);
    return { tussam: r[0], metro: r[1], renfe: [] };
  }

  // --- Las otras fuentes ----------------------------------------------------

  // Las paradas que caen en el radio, agrupadas por nodo: ArcGIS devuelve una
  // fila por línea y parada, así que la misma parada viene repetida.
  async function tussamSinHoras(punto) {
    const url = ARCGIS + '/TUSSAM_Paradas/FeatureServer/0/query?' + new URLSearchParams({
      where: '1=1',
      geometry: punto.lon + ',' + punto.lat,
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      distance: String(RADIO_M),
      units: 'esriSRUnit_Meter',
      outFields: 'Nodo,Nombre,LabelLinea',
      returnGeometry: 'true',
      outSR: '4326',
      f: 'json',
      resultRecordCount: '500',
    });
    const datos = await pedir(url);
    const porNodo = new Map();
    (datos.features || []).forEach(function (f) {
      const a = f.attributes || {};
      const g = f.geometry || {};
      if (!a.Nodo) return;
      let parada = porNodo.get(a.Nodo);
      if (!parada) {
        parada = {
          // El mismo identificador que en la foto: la estrella vale en las dos.
          id: 'tussam:' + a.Nodo,
          op: 'tussam',
          nombre: a.Nombre || '',
          lat: g.y, lon: g.x,
          lineas: [],
        };
        porNodo.set(a.Nodo, parada);
      }
      const label = (a.LabelLinea || '').trim();
      if (label && !parada.lineas.some(function (l) { return l.nombre === label; })) {
        parada.lineas.push({
          nombre: label, destino: '', salen: [], color: S.colorLinea(label, 'tussam'),
        });
      }
    });
    return [...porNodo.values()]
      .map(function (p) { return Object.assign(p, { m: metros(punto, p) }); })
      .sort(function (a, b) { return a.m - b.m; })
      .slice(0, MAX_POR_SECCION);
  }

  async function metroSinHoras(punto) {
    const url = ARCGIS + '/METRO_Estacion/FeatureServer/0/query' +
      '?where=1%3D1&outFields=NOMBRE&returnGeometry=true&outSR=4326&f=json';
    const datos = await pedir(url);
    return (datos.features || [])
      .map(function (f) {
        const g = f.geometry || {};
        return {
          nombre: (f.attributes && f.attributes.NOMBRE) || '',
          op: 'metro', lat: g.y, lon: g.x,
          lineas: [{ nombre: 'L1', destino: '', salen: [], color: COLOR_METRO }],
        };
      })
      .filter(function (e) { return e.lat && e.lon; })
      .map(function (e) { return Object.assign(e, { m: metros(punto, e) }); })
      .sort(function (a, b) { return a.m - b.m; })
      .slice(0, 3);
  }

  async function sevici(punto) {
    const datos = await pedir('https://api.citybik.es/v2/networks/sevici');
    const red = (datos.network && datos.network.stations) || [];
    return red
      .map(function (s) {
        return {
          // CityBikes prefija los nombres con un id opcional y un guion bajo
          // («123_PLAZA…», «_PLAZA DE LA CONCORDIA»). Igual que en la app.
          nombre: (s.name || '').replace(/^\d*_/, '').trim(),
          bicis: s.free_bikes == null ? null : s.free_bikes,
          anclajes: s.empty_slots == null ? null : s.empty_slots,
          lat: s.latitude, lon: s.longitude,
        };
      })
      .map(function (s) { return Object.assign(s, { m: metros(punto, s) }); })
      .sort(function (a, b) { return a.m - b.m; })
      .slice(0, MAX_POR_SECCION);
  }

  // --- Interurbanos (Consorcio de Transporte) -------------------------------

  function ctanGuardadas() {
    try {
      const crudo = localStorage.getItem(CTAN_CACHE);
      if (!crudo) return null;
      const g = JSON.parse(crudo);
      if (!g || !Array.isArray(g.paradas)) return null;
      if (Date.now() - g.cuando > CTAN_DIAS * 86400000) return null;
      return g.paradas;
    } catch (e) { return null; }
  }

  async function ctanParadas() {
    const guardadas = ctanGuardadas();
    if (guardadas) return guardadas;
    const d = await pedir(CTAN + '/paradas/?lang=ES');
    const lista = (d && Array.isArray(d.paradas) ? d.paradas : [])
      // Solo lo que se usa: así lo guardado baja de 255 KB a unos 60.
      .map(function (p) {
        return {
          id: p.idParada,
          nombre: p.nombre || '',
          municipio: p.municipio || '',
          lat: parseFloat(p.latitud),
          lon: parseFloat(p.longitud),
        };
      })
      .filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
    try {
      localStorage.setItem(CTAN_CACHE,
        JSON.stringify({ cuando: Date.now(), paradas: lista }));
    } catch (e) {}
    return lista;
  }

  async function ctan(punto) {
    const todas = await ctanParadas();
    const cerca = todas
      .map(function (p) { return Object.assign({}, p, { m: metros(punto, p) }); })
      .filter(function (p) { return p.m <= CTAN_RADIO_M; })
      .sort(function (a, b) { return a.m - b.m; })
      .slice(0, CTAN_MAX);
    // Las salidas solo de las que se van a enseñar: una petición por parada.
    await Promise.all(cerca.map(async function (p) {
      p.id = 'ctat:' + p.id;
      p.op = 'ctat';
      p.conHorario = true;
      p.lineas = await S.salidasDelConsorcio(p.id.replace('ctat:', ''))
        .catch(function () { p.conHorario = false; return []; });
    }));
    return cerca;
  }

  // --- Pintado -------------------------------------------------------------

  function seccion(titulo, color) {
    const s = el('section', 't-seccion');
    const h = el('h2', 't-titulo', titulo);
    h.style.borderLeftColor = color;
    s.appendChild(h);
    return s;
  }

  function filaBase(nombre, metrosDist) {
    const fila = el('li', 't-fila');
    const cuerpo = el('div', 't-cuerpo');
    cuerpo.appendChild(el('span', 't-nombre', nombre));
    fila.appendChild(cuerpo);
    if (isFinite(metrosDist)) {
      fila.appendChild(el('span', 't-dist', distanciaTexto(metrosDist)));
    }
    return { fila: fila, cuerpo: cuerpo };
  }

  const LINEAS_A_LA_VISTA = 3;

  // Una parada: nombre, distancia, estrella y cuándo salen sus líneas.
  function filaParada(p, ahora) {
    const { fila, cuerpo: cabeza } = filaBase(p.nombre, p.m);
    fila.classList.add('con-salidas');
    // Debajo y a todo lo ancho: al lado de la distancia, los destinos salían
    // cortados.
    const cuerpo = el('div', 't-salidas');
    if (p.municipio) cabeza.appendChild(el('span', 't-detalle', p.municipio));

    const viva = function (l) {
      return l.salen.some(function (x) { return x >= ahora.min - 1; });
    };
    const conSalida = p.lineas.filter(viva);
    const abierta = abiertas.has(p.id);
    (abierta ? conSalida : conSalida.slice(0, LINEAS_A_LA_VISTA)).forEach(function (l) {
      cuerpo.appendChild(S.filaLinea(l, ahora));
    });
    if (!conSalida.length && p.conHorario) {
      // De madrugada es lo normal y no un fallo: se dice, para que no parezca
      // roto.
      cuerpo.appendChild(el('span', 't-detalle', p.op === 'ctat'
        ? 'Sin salidas en la próxima hora' : 'Sin salidas en la próxima hora y media'));
    }
    if (!p.conHorario && p.op === 'ctat' || p.sinHorario) {
      cuerpo.appendChild(el('span', 't-detalle', 'Ahora mismo no podemos leer el horario'));
    }
    // Las que no salen pronto, solo con su número: dicen qué pasa por aquí.
    // Una vez cada número: en Cercanías cada recorrido de la C5 es una línea.
    const dichas = new Set(conSalida.map(function (l) { return l.nombre; }));
    const resto = p.lineas.filter(function (l) {
      if (dichas.has(l.nombre)) return false;
      dichas.add(l.nombre);
      return true;
    });
    if (resto.length && (abierta || conSalida.length <= LINEAS_A_LA_VISTA)) {
      const chips = el('div', 't-lineas');
      resto.forEach(function (l) {
        const chip = el('span', 't-linea', l.nombre);
        chip.style.background = l.color;
        chip.style.color = S.textoSobre(l.color);
        chips.appendChild(chip);
      });
      cuerpo.appendChild(chips);
    }
    if (conSalida.length > LINEAS_A_LA_VISTA) {
      const b = el('button', 't-mas', abierta
        ? 'Ver menos' : 'Ver las ' + conSalida.length + ' salidas');
      b.type = 'button';
      b.setAttribute('aria-expanded', abierta ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (abierta) abiertas.delete(p.id); else abiertas.add(p.id);
        pintar();
        enfocar('mas', p.id);
      });
      b.dataset.mas = p.id;
      cuerpo.appendChild(b);
    }
    if (p.id) fila.appendChild(botonEstrella(p));
    if (cuerpo.children.length) fila.appendChild(cuerpo);
    return fila;
  }

  // Al repintar, el botón que se acaba de pulsar es otro: sin esto, quien va
  // con teclado volvía al principio de la página.
  function enfocar(que, id) {
    const b = [...document.querySelectorAll('[data-' + que + ']')]
      .find(function (x) { return x.dataset[que] === id; });
    if (b) b.focus({ preventScroll: true });
  }

  function botonEstrella(p) {
    const marcada = S.esFavorita(p.id);
    const b = el('button', 't-estrella' + (marcada ? ' marcada' : ''), marcada ? '★' : '☆');
    b.type = 'button';
    b.dataset.estrella = p.id;
    b.setAttribute('aria-pressed', marcada ? 'true' : 'false');
    b.setAttribute('aria-label', 'Tu parada: ' + p.nombre);
    b.title = marcada ? 'Quitar de tus paradas' : 'Marcar como tu parada';
    b.addEventListener('click', async function () {
      const queda = S.alternar(p);
      estado.hidden = false;
      if (queda === null) {
        estado.textContent = 'Tu navegador no deja guardar la parada.';
        return;
      }
      estado.textContent = queda
        ? p.nombre + ': la tienes aquí arriba y en Explorar, nada más entrar.'
        : p.nombre + ' ya no está entre tus paradas.';
      await leerMias();
      pintar();
      enfocar('estrella', p.id);
    });
    return b;
  }

  function pintarParadas(titulo, color, paradas, siNada, ahora) {
    const s = seccion(titulo, color);
    // Las marcadas van arriba, en «Tus paradas», como en la app.
    const lista = el('ul', 't-lista');
    paradas.filter(function (p) { return !S.esFavorita(p.id); })
      .forEach(function (p) { lista.appendChild(filaParada(p, ahora)); });
    if (lista.children.length) s.appendChild(lista);
    else s.appendChild(el('p', 't-nada', paradas.length ? 'La tienes arriba, en tus paradas.' : siNada));
    return s;
  }

  function pintarSevici(estaciones) {
    const s = seccion('Bici (Sevici)', COLOR_SEVICI);
    if (!estaciones.length) {
      s.appendChild(el('p', 't-nada', 'No hemos podido leer las estaciones de Sevici.'));
      return s;
    }
    const lista = el('ul', 't-lista');
    estaciones.forEach(function (e) {
      const { fila, cuerpo } = filaBase(e.nombre, e.m);
      // Las dos cifras, porque las dos hacen falta: una para coger bici y la
      // otra para poder dejarla.
      const partes = [];
      if (e.bicis != null) partes.push(e.bicis === 1 ? '1 bici' : e.bicis + ' bicis');
      if (e.anclajes != null) partes.push(e.anclajes === 1 ? '1 anclaje libre' : e.anclajes + ' anclajes libres');
      if (partes.length) cuerpo.appendChild(el('span', 't-detalle', partes.join(' · ')));
      lista.appendChild(fila);
    });
    s.appendChild(lista);
    return s;
  }

  // --- Arranque ------------------------------------------------------------

  function pintar() {
    const ahora = S.ahoraEnSevilla();

    tuyas.textContent = '';
    if (mias.length) {
      const s = seccion('Tus paradas', 'var(--dorado)');
      const lista = el('ul', 't-lista');
      mias.forEach(function (p) {
        lista.appendChild(filaParada(Object.assign({ conHorario: !p.sinHorario }, p, {
          m: punto ? metros(punto, p) : NaN,
        }), ahora));
      });
      s.appendChild(lista);
      tuyas.appendChild(s);
    }

    secciones.textContent = '';
    if (cerca) {
      secciones.append(
        pintarParadas('Autobús (Tussam)', '#B40129', cerca.tussam,
          'No hay paradas de Tussam a menos de 700 m.', ahora),
        pintarParadas('Metro', COLOR_METRO, cerca.metro,
          'No hemos podido leer las estaciones de metro.', ahora));
      if (cerca.renfe.length) {
        secciones.append(pintarParadas('Cercanías', COLOR_RENFE, cerca.renfe, '', ahora));
      }
      secciones.append(
        pintarParadas('Interurbanos (Consorcio)', COLOR_CTAN, cerca.ctan,
          'No hay paradas del Consorcio a menos de 3 km. Son las de los ' +
          'autobuses entre Sevilla y los pueblos.', ahora),
        pintarSevici(cerca.sevici));
    }
    document.getElementById('nota-horario').hidden = !mias.length && !cerca;
    pintarPista();
  }

  async function leerMias() {
    mias = await S.misParadas(S.ahoraEnSevilla()).catch(function () { return []; });
  }

  // Para qué es la estrella: tres visitas como mucho, y se va al marcar una o
  // al cerrarla. Como `PistaEstrella` en la app.
  const CLAVE_PISTA = 'sevi-pista-estrella';
  let conPista = null;
  function pintarPista() {
    if (conPista === null && cerca) {
      try {
        const veces = Number(localStorage.getItem(CLAVE_PISTA) || 0);
        conPista = veces < 3 && !S.favoritas().length;
        if (conPista) localStorage.setItem(CLAVE_PISTA, String(veces + 1));
      } catch (e) { conPista = false; }
    }
    pista.hidden = !(conPista && cerca && !mias.length);
  }
  document.getElementById('pista-cerrar').addEventListener('click', function () {
    conPista = false;
    try { localStorage.setItem(CLAVE_PISTA, '3'); } catch (e) {}
    pista.hidden = true;
  });

  async function leerCerca() {
    const ahora = S.ahoraEnSevilla();
    // Cada sección falla por su cuenta: que CityBikes esté caído no deja sin
    // autobuses a nadie.
    const [u, bicis, interurbanos] = await Promise.all([
      urbanas(punto, ahora).catch(function () { return { tussam: [], metro: [], renfe: [] }; }),
      sevici(punto).catch(function () { return []; }),
      ctan(punto).catch(function () { return []; }),
    ]);
    cerca = Object.assign({ sevici: bicis, ctan: interurbanos }, u);
  }

  async function buscar(donde) {
    punto = donde;
    estado.textContent = 'Buscando lo que tienes cerca…';
    await leerCerca();
    estado.textContent = '';
    estado.hidden = true;
    if (caja) caja.hidden = true;
    pintar();
  }

  // Los minutos se rehacen cada 30 s con lo que ya hay y cada dos minutos se
  // vuelve a leer. Con la pestaña escondida, nada; al volver, lo de ahora.
  async function releer() {
    await Promise.all([leerMias(), punto && cerca ? leerCerca() : null]);
    pintar();
  }
  let vueltas = 0;
  setInterval(function () {
    if (document.hidden) return;
    if (++vueltas % 4 === 0) releer(); else pintar();
  }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) releer();
  });

  // Un PC no tiene GPS: el navegador estima dónde está por la conexión y puede
  // fallar en kilómetros. Con más de estos metros de error, no se usa.
  const ERROR_MAXIMO = 500;

  function ubicar() {
    if (!navigator.geolocation) {
      estado.textContent = 'Tu navegador no sabe decirnos dónde estás.';
      return;
    }
    estado.hidden = false;
    estado.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(
      function (p) {
        if (!(p.coords.accuracy <= ERROR_MAXIMO)) {
          estado.textContent = 'Tu navegador no sabe bien dónde estás, y te enseñaríamos paradas ' +
            'que no son las tuyas. Es normal en un ordenador, que no tiene GPS: prueba desde el móvil.';
          return;
        }
        buscar({ lat: p.coords.latitude, lon: p.coords.longitude });
      },
      function () {
        estado.textContent = 'Sin tu ubicación no podemos decirte qué tienes cerca. ' +
          'Puedes permitirla y volver a intentarlo.';
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  const boton = document.getElementById('btn-ubicacion');
  if (boton) boton.addEventListener('click', ubicar);

  // Tus paradas no necesitan la ubicación: salen ya.
  leerMias().then(pintar);

  // Si el permiso ya está concedido, no se hace esperar a nadie: esta página
  // no es nada sin la ubicación.
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' })
      .then(function (p) { if (p.state === 'granted') ubicar(); })
      .catch(function () {});
  }
})();
