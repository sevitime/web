// Las paradas con estrella y cuándo sale lo siguiente (19-dic-2026).
//
// Lo comparten `/transporte/` y la tarjeta «Tu parada» de `/explorar/`. Es la
// pareja de `foto_transporte.dart`, `tu_parada_provider.dart` y
// `texto_salida.dart` en la app, con la misma foto diaria de horarios
// (Tussam, metro y Cercanías; 130 KB comprimida) y las mismas reglas. Lo que
// sale de ella es **horario**, no directo. `tool/paradas.test.mjs` la prueba.
//
// Las estrellas se quedan en este navegador, como en la app se quedan en el
// móvil: no hacen falta cuenta ni servidor.
(function () {
  'use strict';

  const FOTO = 'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/transporte-sevilla.json';
  const CTAN = 'https://api.ctan.es/v1/Consorcios/1';
  const CLAVE = 'sevi-paradas-v1';
  const VENTANA_MIN = 90;
  // A partir de aquí no se dice la distancia en la tarjeta: es la parada de
  // casa vista desde lejos.
  const CERCA_M = 2500;

  // Colores oficiales de las líneas de Tussam, copiados de
  // `TussamService._coloresLineas` en el repo de la app. La foto no los trae.
  const AZULES = ['21', '24', '27'];
  const VERDES = ['32', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
  const NARANJAS = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'EA'];
  const COLOR_OP = {
    tussam: '#f54129', tranvia: '#f54129', metro: '#0D6928',
    renfe: '#EF3340', ctat: '#E35205',
  };

  function colorLinea(nombre, op, color) {
    if (color) return color;
    if (op !== 'tussam' && op !== 'tranvia') return COLOR_OP[op] || COLOR_OP.tussam;
    if (AZULES.indexOf(nombre) !== -1) return '#000d6f';
    if (VERDES.indexOf(nombre) !== -1) return '#008431';
    if (NARANJAS.indexOf(nombre) !== -1) return '#f5a623';
    return COLOR_OP.tussam;
  }

  // Blanco salvo sobre los colores claros (el celeste de la C1, el naranja de
  // las A), donde no se leía.
  function textoSobre(color) {
    const n = parseInt(String(color).replace('#', ''), 16);
    const luz = (299 * (n >> 16 & 255) + 587 * (n >> 8 & 255) + 114 * (n & 255)) / 1000;
    return luz > 150 ? '#000' : '#fff';
  }

  // --- La hora, en Sevilla --------------------------------------------------

  // { fecha: '2026-12-19', min: 483.5 }: minutos desde la medianoche de
  // Sevilla, aunque quien mira tenga el reloj en otra zona.
  function ahoraEnSevilla(fecha) {
    const v = {};
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(fecha || new Date()).forEach(function (p) { v[p.type] = p.value; });
    return {
      fecha: v.year + '-' + v.month + '-' + v.day,
      min: Number(v.hour) * 60 + Number(v.minute) + Number(v.second) / 60,
    };
  }

  function otroDia(fecha, dias) {
    return new Date(Date.parse(fecha + 'T00:00:00Z') + dias * 86400000)
      .toISOString().slice(0, 10);
  }

  function reloj(min) {
    const m = ((Math.floor(min) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' +
      String(m % 60).padStart(2, '0');
  }

  // «ahora», «4 min» o, a partir de una hora, la del reloj. `sale` y `ahora`
  // en minutos desde la medianoche de hoy.
  function textoSalida(sale, ahora) {
    const faltan = sale - ahora;
    if (faltan < 1) return 'ahora';
    if (faltan < 60) return Math.floor(faltan) + ' min';
    return reloj(sale);
  }

  // «4 · 16 min» si las dos van en minutos; si no, «4 min · 08:15».
  function textoSalidas(salen, ahora) {
    const t = salen.map(function (s) { return textoSalida(s, ahora); });
    if (t.length > 1 && t.every(function (x) { return / min$/.test(x); })) {
      return t.map(function (x) { return x.replace(' min', ''); }).join(' · ') + ' min';
    }
    return t.join(' · ');
  }

  // --- La foto de horarios --------------------------------------------------

  let pedida = null;

  // null si no se puede leer. Una vez por página; si la página se queda
  // abierta y cambia el día, se vuelve a pedir.
  function foto(ahora) {
    if (!pedida) {
      pedida = fetch(FOTO).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (f) { return f && f.version === 1 ? f : null; })
        .catch(function () { return null; });
      pedida.then(function (f) { if (!f) pedida = null; });
    }
    const actual = pedida;
    return actual.then(function (f) {
      const hoy = (ahora || ahoraEnSevilla()).fecha;
      if (f && !f.dias[hoy] && !f.repetida) {
        f.repetida = true;
        pedida = null;
        return foto(ahora);
      }
      return f;
    });
  }

  function opDeParada(f, p) {
    const soloTranvia = p.op === 'tussam' && p.lineas.length > 0 &&
      p.lineas.every(function (l) { return f.lineas[l] && f.lineas[l].tipo === 'tranvia'; });
    return soloTranvia ? 'tranvia' : p.op;
  }

  // Como `esLineaAuxiliarTussam` en la app: van al final.
  function esAuxiliar(nombre) {
    return /^(A|TB)/.test(nombre) || ['EA', 'LN', 'LS', 'T1'].indexOf(nombre) !== -1;
  }

  // Las líneas de una parada: primero las que salen en la próxima hora y
  // media, por orden, y detrás las demás sin horas. `salen` va en minutos
  // desde la medianoche de hoy (negativo o más de 1440 si es otro día).
  function lineasDe(f, p, ahora) {
    const grupos = new Map();
    [-1, 0, 1].forEach(function (delta) {
      const dia = f.dias[otroDia(ahora.fecha, delta)];
      ((dia && dia[p.id]) || []).forEach(function (g) {
        let m = 0;
        for (let i = 0; i < g[2].length; i++) {
          // La primera hora va tal cual y las demás, como minutos desde la
          // anterior.
          m += g[2][i];
          const sale = m + delta * 1440;
          if (sale < ahora.min) continue;
          if (sale >= ahora.min + VENTANA_MIN) break;
          const clave = g[0] + '\u0000' + g[1];
          if (!grupos.has(clave)) grupos.set(clave, { id: g[0], destino: g[1], salen: [] });
          grupos.get(clave).salen.push(sale);
        }
      });
    });
    const lista = [...grupos.values()];
    lista.forEach(function (l) { l.salen.sort(function (a, b) { return a - b; }); });
    lista.sort(function (a, b) { return a.salen[0] - b.salen[0]; });
    p.lineas.forEach(function (id) {
      if (!lista.some(function (l) { return l.id === id; })) {
        lista.push({ id: id, destino: '', salen: [] });
      }
    });
    lista.forEach(function (l) {
      const d = f.lineas[l.id] || {};
      l.nombre = d.nombre || l.id.split(':').pop();
      l.color = colorLinea(l.nombre, d.op || p.op, d.color);
    });
    if (p.op !== 'tussam') return lista;
    return lista.filter(function (l) { return !esAuxiliar(l.nombre); })
      .concat(lista.filter(function (l) { return esAuxiliar(l.nombre); }));
  }

  // Los autobuses del Consorcio no están en la foto: su servicio devuelve lo
  // que sale en la próxima hora. Como `_lineasCtat` en la app.
  function lineasDelConsorcio(servicios, ahora) {
    const grupos = new Map();
    (servicios || []).forEach(function (s) {
      const hm = /^(\d{1,2}):(\d{2})/.exec(s.servicio || '');
      if (!hm) return;
      let sale = Number(hm[1]) * 60 + Number(hm[2]);
      // Pasada la medianoche, una «00:10» es de mañana.
      if (sale < ahora.min - 60) sale += 1440;
      if (sale < ahora.min) return;
      // El código es la primera palabra: «M-101A Circular Bormujos…».
      const nombre = (s.nombre || '').trim().split(' ')[0];
      const clave = nombre + '\u0000' + (s.destino || '');
      if (!grupos.has(clave)) {
        grupos.set(clave, {
          id: 'ctat:' + nombre, nombre: nombre, destino: s.destino || '',
          color: COLOR_OP.ctat, salen: [],
        });
      }
      grupos.get(clave).salen.push(sale);
    });
    const lista = [...grupos.values()];
    lista.forEach(function (l) { l.salen.sort(function (a, b) { return a - b; }); });
    return lista.sort(function (a, b) { return a.salen[0] - b.salen[0]; });
  }

  function salidasDelConsorcio(id, ahora) {
    return fetch(CTAN + '/paradas/' + encodeURIComponent(id) + '/servicios?lang=ES')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { return lineasDelConsorcio(d && d.servicios, ahora || ahoraEnSevilla()); });
  }

  // --- Las estrellas --------------------------------------------------------

  function favoritas() {
    try {
      const l = JSON.parse(localStorage.getItem(CLAVE) || '[]');
      return Array.isArray(l)
        ? l.filter(function (p) { return p && p.id && isFinite(p.lat) && isFinite(p.lon); })
        : [];
    } catch (e) { return []; }
  }

  function esFavorita(id) {
    return favoritas().some(function (p) { return p.id === id; });
  }

  // Devuelve si ha quedado marcada, o null si el navegador no deja guardar.
  function alternar(p) {
    const lista = favoritas();
    const estaba = lista.some(function (x) { return x.id === p.id; });
    const nueva = estaba
      ? lista.filter(function (x) { return x.id !== p.id; })
      : lista.concat([{ id: p.id, nombre: p.nombre, lat: p.lat, lon: p.lon, op: p.op }]);
    try { localStorage.setItem(CLAVE, JSON.stringify(nueva)); }
    catch (e) { return null; }
    return !estaba;
  }

  // Las marcadas, con sus líneas. `sinHorario` si no se ha podido leer: no es
  // lo mismo que «no sale nada».
  async function misParadas(ahora) {
    const lista = favoritas();
    if (!lista.length) return [];
    const f = lista.some(function (p) { return p.op !== 'ctat'; }) ? await foto(ahora) : null;
    return Promise.all(lista.map(async function (p) {
      if (p.op === 'ctat') {
        try {
          return Object.assign({}, p, {
            lineas: await salidasDelConsorcio(p.id.replace('ctat:', ''), ahora),
          });
        } catch (e) { return Object.assign({}, p, { lineas: [], sinHorario: true }); }
      }
      const enFoto = f && f.paradas.find(function (x) { return x.id === p.id; });
      if (!enFoto || !f.dias[ahora.fecha]) {
        return Object.assign({}, p, { lineas: [], sinHorario: true });
      }
      return Object.assign({}, p, { nombre: enFoto.nombre, lineas: lineasDe(f, enFoto, ahora) });
    }));
  }

  // La que va en la tarjeta: primero las que tienen salidas y, de esas, la
  // más cercana; sin ubicación, la primera que se marcó.
  function paraLaPortada(paradas, punto, metros) {
    const conHorario = paradas.filter(function (p) { return !p.sinHorario; });
    const conSalidas = conHorario.filter(function (p) {
      return p.lineas.some(function (l) { return l.salen.length; });
    });
    const entre = conSalidas.length ? conSalidas : conHorario;
    if (!entre.length) return null;
    if (!punto) return entre[0];
    return entre.reduce(function (a, b) {
      return metros(punto, b) < metros(punto, a) ? b : a;
    });
  }

  // --- Lo que se pinta igual en las dos páginas -----------------------------

  // «27  Sevilla Este  4 · 16 min»
  function filaLinea(l, ahora) {
    const fila = document.createElement('div');
    fila.className = 'salida';
    const chapa = document.createElement('span');
    chapa.className = 'salida-linea';
    chapa.style.background = l.color;
    chapa.style.color = textoSobre(l.color);
    chapa.textContent = l.nombre;
    const destino = document.createElement('span');
    destino.className = 'salida-destino';
    destino.textContent = l.destino;
    const hora = document.createElement('span');
    hora.className = 'salida-hora';
    hora.textContent = textoSalidas(
      l.salen.filter(function (s) { return s >= ahora.min - 1; }).slice(0, 2), ahora.min);
    fila.append(chapa, destino, hora);
    return fila;
  }

  globalThis.SeviParadas = {
    VENTANA_MIN, CERCA_M, ahoraEnSevilla, textoSalida, textoSalidas, foto, opDeParada,
    lineasDe, lineasDelConsorcio, salidasDelConsorcio, favoritas, esFavorita, alternar,
    misParadas, paraLaPortada, filaLinea, colorLinea, textoSobre,
  };
})();
