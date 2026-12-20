// Gasolineras (16-dic-2026): el orden por precio, la distancia y si está
// abierta según su horario. La misma lógica que la app
// (lib/data/gasolineras.dart) y los mismos casos en sus tests
// (tool/gasolineras.test.mjs y test/data/gasolineras_test.dart).
(function (raiz) {
  'use strict';

  const COMBUSTIBLES = [
    { clave: 'g95', corto: 'Gasolina 95', largo: 'Gasolina 95' },
    { clave: 'diesel', corto: 'Diésel', largo: 'Diésel' },
    { clave: 'g98', corto: 'Gasolina 98', largo: 'Gasolina 98' },
    { clave: 'diesel_premium', corto: 'Diésel+', largo: 'Diésel premium' },
    { clave: 'glp', corto: 'GLP', largo: 'GLP (autogás)' },
  ];
  const RADIOS = [5, 10, 25];
  const DIAS = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6, D: 7 };

  const SEVILLA = { lat: 37.3891, lon: -5.9845 };

  // El rectángulo de la provincia, el mismo que `SEVITIME_PROVINCIA_BOUNDS`
  // de mapa/estilo-mapa.js (con margen). En un ordenador sin GPS la
  // ubicación del navegador se estima por red y puede caer en Madrid o en el
  // nodo del operador; sin esta comprobación la página buscaba gasolineras
  // de Sevilla en un radio de 25 km alrededor de allí y decía que no había
  // ninguna. No es la silueta exacta de la provincia: para decidir si la
  // ubicación es creíble basta el rectángulo.
  const LIMITES_PROVINCIA = {
    latMin: 36.7771915, latMax: 38.2620901,
    lonMin: -6.6185147, lonMax: -4.5733503,
  };

  function enLaProvincia(lat, lon) {
    return lat >= LIMITES_PROVINCIA.latMin && lat <= LIMITES_PROVINCIA.latMax &&
      lon >= LIMITES_PROVINCIA.lonMin && lon <= LIMITES_PROVINCIA.lonMax;
  }

  // Por día (1-7), los tramos en minutos. null si no se entiende.
  function leerHorario(horario) {
    const texto = String(horario || '').trim().toUpperCase();
    if (!texto) return null;
    const porDia = {};
    for (const parte of texto.split(';')) {
      const m = /^\s*([LMXJVSD])(?:-([LMXJVSD]))?\s*:\s*(.+?)\s*$/.exec(parte);
      if (!m) return null;
      const desde = DIAS[m[1]];
      const hasta = DIAS[m[2] || m[1]];
      if (hasta < desde) return null;
      const tramos = [];
      if (m[3] === '24H') {
        tramos.push([0, 1440]);
      } else {
        for (const t of m[3].split(/\s+Y\s+/)) {
          const h = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(t.trim());
          if (!h) return null;
          const a = +h[1] * 60 + +h[2];
          let b = +h[3] * 60 + +h[4];
          if (b === 0 || b === 1439) b = 1440;
          if (a >= 1440 || b > 1440) return null;
          tramos.push([a, b]);
        }
      }
      for (let d = desde; d <= hasta; d++) (porDia[d] = porDia[d] || []).push(...tramos);
    }
    const dias = Object.keys(porDia);
    // «L: 06:00-22:00» a secas: dudoso, mejor no decir nada.
    if (dias.length === 1 && dias[0] === '1') return null;
    return porDia;
  }

  // dia: 1 lunes … 7 domingo; minuto desde las 0:00. true, false o null.
  function abiertaEn(horario, dia, minuto) {
    const h = leerHorario(horario);
    if (!h) return null;
    return (h[dia] || []).some(([a, b]) => b > a ? (minuto >= a && minuto < b) : (minuto >= a || minuto < b));
  }

  function abiertaSiempre(horario) {
    const h = leerHorario(horario);
    return !!h && Object.keys(h).length === 7 &&
      Object.values(h).every((t) => t.some(([a, b]) => a === 0 && b === 1440));
  }

  // El día y el minuto de ahora en Sevilla.
  function ahoraEnSevilla(fecha) {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(fecha);
    const v = (t) => p.find((x) => x.type === t).value;
    const dia = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[v('weekday')];
    return { dia, minuto: (+v('hour') % 24) * 60 + +v('minute') };
  }

  function metrosEntre(lat1, lon1, lat2, lon2) {
    const r = 6371000;
    const rad = (x) => x * Math.PI / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * r * Math.asin(Math.sqrt(a));
  }

  // { lista: [{g, precio, metros}], radioKm }. Con origen, las de menos de
  // radioKm (y si hay menos de `minimo`, el siguiente radio); sin él, las
  // del municipio.
  function ordenadas(todas, combustible, { origen = null, radioKm = 5, municipio = null, minimo = 3 } = {}) {
    const con = (radio) => {
      const lista = [];
      for (const g of todas) {
        const p = g[combustible];
        if (p == null) continue;
        if (origen) {
          const m = metrosEntre(origen.lat, origen.lon, g.lat, g.lon);
          if (m > radio * 1000) continue;
          lista.push({ g, precio: +p, metros: m });
        } else if (!municipio || g.municipio === municipio) {
          lista.push({ g, precio: +p, metros: null });
        }
      }
      return lista.sort((a, b) => a.precio - b.precio || (a.metros || 0) - (b.metros || 0));
    };
    if (!origen) return { lista: con(0), radioKm: 0 };
    let radio = radioKm;
    let lista = con(radio);
    for (const r of RADIOS) {
      if (lista.length >= minimo || r <= radio) continue;
      radio = r;
      lista = con(radio);
    }
    return { lista, radioKm: radio };
  }

  const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y', 'E']);
  function rotuloLegible(rotulo) {
    return String(rotulo || '').trim().split(/\s+/).map((p, i) => {
      if (i > 0 && PARTICULAS.has(p)) return p.toLowerCase();
      const letras = p.replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, '');
      if (letras.length <= 3 || p.includes('.')) return p;
      if (p !== p.toUpperCase()) return p;
      const minus = p.toLowerCase();
      return minus[0].toUpperCase() + minus.slice(1);
    }).join(' ');
  }

  const precioTexto = (p) => (+p).toFixed(3).replace('.', ',') + ' €';
  function distanciaTexto(m) {
    if (m < 950) return 'a ' + Math.round(m / 50) * 50 + ' m';
    const km = m / 1000;
    return km < 10 ? 'a ' + km.toFixed(1).replace('.', ',') + ' km' : 'a ' + Math.round(km) + ' km';
  }

  raiz.SeviGasolineras = {
    COMBUSTIBLES, RADIOS, SEVILLA, LIMITES_PROVINCIA, enLaProvincia,
    leerHorario, abiertaEn, abiertaSiempre, ahoraEnSevilla,
    ordenadas, rotuloLegible, precioTexto, distanciaTexto, metrosEntre,
  };
})(typeof window !== 'undefined' ? window : globalThis);
