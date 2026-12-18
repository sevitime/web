// Lo que se mueve en «En vivo» (18-dic-2026): trenes que siguen su vía,
// coches, gente paseando, barcos en la dársena y la lluvia (`vivo-lluvia.js`). Lo enciende `mapa/en-vivo.js`.
//
// Decisiones:
//  * **Un lienzo 2D encima del mapa**, no capas de MapLibre: mover un punto
//    en una capa obliga a repintar el mapa entero; aquí solo se redibujan
//    unas decenas de figuras. A 30 cuadros por segundo de cerca y 20 de
//    lejos, y nada con la pestaña oculta o tras 10 min sin tocar.
//  * **Los trenes son datos**: la posición es la de Renfe. Entre un aviso y
//    el siguiente (unos 30-40 s) avanzan por la vía a su última velocidad, y
//    se corrigen sin saltos ni marcha atrás. Nunca se adelantan más de
//    `MAX_ADELANTO_S` al último aviso.
//  * **La gente, los coches y los barcos son ambiente, no datos**: el panel
//    lo dice. La gente y los coches van apagados de serie, porque
//    ensuciaban el mapa, y tienen su botón. Los coches sí frenan donde la DGT
//    marca una incidencia, y hay más o menos según la hora.
//  * **La lluvia es un dato**: si llueve en lo que se mira, llueve, salen los
//    paraguas y los coches van con luces.
//  * **La gente pasea donde se pasea**: por las calles peatonales y los
//    caminos que ya trae el mapa, en cualquier pueblo. Más por la tarde, poca
//    de madrugada.
//  * Con «reducir movimiento», trenes quietos en su sitio y sin ambiente.
(function () {
  'use strict';

  const RENFE = '#E30613';
  const KY = 110950;
  const KX = 111320 * Math.cos(37.4 * Math.PI / 180);
  const MAX_ADELANTO_S = 35;
  // Sin dos posiciones todavía: un Cercanías entre paradas, por lo bajo.
  const V_INICIAL = 14;
  // Hacia dónde van los trenes impares por la línea de `vias.json` (los pares,
  // al revés). Comprobado con los datos del 18-dic-2026; en las líneas que no
  // están aquí se espera a ver dos posiciones.
  const IMPARES = { C1: 1, C3: 1, C5: -1 };
  const ZOOM_GENTE = 12.7;
  // Desde aquí, una nube taparía el barrio entero: llueve en la pantalla.
  const ZOOM_LLUVIA = 12;

  // --- Geometría (sin mapa: se prueba en tool/vivo_animado.test.mjs) -----

  function metros(a, b) {
    return Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
  }

  /// Una línea con los metros acumulados en cada punto.
  function medir(puntos) {
    const acum = [0];
    for (let i = 1; i < puntos.length; i++) acum.push(acum[i - 1] + metros(puntos[i - 1], puntos[i]));
    return { puntos, acum, largo: acum[acum.length - 1] };
  }

  /// El punto que está a `s` metros del principio.
  function enMetro(l, s) {
    const x = Math.max(0, Math.min(l.largo, s));
    let a = 0;
    let b = l.acum.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (l.acum[m] <= x) a = m; else b = m;
    }
    const tramo = l.acum[b] - l.acum[a];
    const f = tramo ? (x - l.acum[a]) / tramo : 0;
    const p = l.puntos[a];
    const q = l.puntos[b];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }

  /// Dónde cae un punto sobre la línea: `s` y a cuántos metros queda. Si la
  /// línea pasa dos veces por el mismo sitio (la C4 es circular), gana la
  /// pasada más cercana a `cerca`.
  function proyectar(l, punto, cerca) {
    const pasadas = [];
    let mejor = Infinity;
    for (let i = 1; i < l.puntos.length; i++) {
      const a = l.puntos[i - 1];
      const dx = (l.puntos[i][0] - a[0]) * KX;
      const dy = (l.puntos[i][1] - a[1]) * KY;
      const px = (punto[0] - a[0]) * KX;
      const py = (punto[1] - a[1]) * KY;
      const n = dx * dx + dy * dy;
      const t = n ? Math.max(0, Math.min(1, (px * dx + py * dy) / n)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      mejor = Math.min(mejor, d);
      pasadas.push({ d, s: l.acum[i - 1] + t * Math.sqrt(n) });
    }
    const buenas = pasadas.filter((p) => p.d <= mejor + 40);
    if (cerca == null) return buenas.reduce((a, b) => (b.d < a.d ? b : a));
    return buenas.reduce((a, b) => (Math.abs(b.s - cerca) < Math.abs(a.s - cerca) ? b : a));
  }

  /// La vía de un tren: la de su línea o, si va por otra, la que tenga debajo.
  function viaDe(vias, linea, punto) {
    const nombre = String(linea || '').replace(/[A-Z]$/, '');
    if (vias[nombre] && proyectar(vias[nombre], punto).d < 250) return nombre;
    return Object.keys(vias).find((k) => proyectar(vias[k], punto).d < 250) || null;
  }

  function sentidoPorNumero(id, via) {
    const m = /V(\d+)C/.exec(String(id));
    if (!m || !IMPARES[via]) return 0;
    return Number(m[1]) % 2 ? IMPARES[via] : -IMPARES[via];
  }

  /// Lo que se sabe de un tren al llegar un aviso. `previo`, lo de antes;
  /// `ahora` en segundos.
  function anotar(previo, t, vias, ahora) {
    const punto = [t.lon, t.lat];
    const via = viaDe(vias, t.linea, punto);
    const mismo = previo && previo.via === via;
    const e = {
      id: t.id, dato: t, via, punto,
      s: 0, sDato: 0, desde: ahora, sentido: 0, v: 0, parado: !!t.parado || !!t.cancelado,
    };
    if (!via) return e;
    e.sDato = proyectar(vias[via], punto, mismo ? previo.sDato : null).s;
    e.sentido = mismo && previo.sentido ? previo.sentido : sentidoPorNumero(t.id, via);
    e.v = V_INICIAL;
    e.s = e.sDato;
    if (!mismo) return e;
    const andado = e.sDato - previo.sDato;
    if (Math.abs(andado) > 30) {
      e.sentido = Math.sign(andado);
      e.v = Math.max(6, Math.min(40, Math.abs(andado) / Math.max(15, ahora - previo.desde)));
    } else {
      // El mismo dato otra vez: su reloj sigue contando desde que llegó.
      e.desde = previo.desde;
      e.sDato = previo.sDato;
      e.v = previo.v;
    }
    // Más de 3 km de golpe no es un tren andando: se pone donde está.
    if (Math.abs(e.sDato - previo.s) < 3000) e.s = previo.s;
    return e;
  }

  /// Mueve un tren `dt` segundos. Persigue el punto donde debería ir ahora,
  /// acelerando o frenando; si se ha pasado, espera: no da marcha atrás.
  function avanzar(e, dt, ahora, largo) {
    if (!e.via) return;
    const edad = Math.min(MAX_ADELANTO_S, Math.max(0, ahora - e.desde));
    const meta = Math.max(0, Math.min(largo, e.sDato + (e.parado ? 0 : e.sentido * e.v * edad)));
    const sentido = e.sentido || Math.sign(meta - e.s);
    const falta = (meta - e.s) * sentido;
    if (falta <= 0) return;
    const paso = Math.min(falta, Math.max(4, Math.min(60, falta / 6)) * dt);
    e.s += paso * sentido;
  }

  /// Cuánta gente hay en la calle a cada hora (de 0 a 1).
  function animacionDeLaHora(h) {
    if (h < 7) return 0.12;
    if (h < 9) return 0.45;
    if (h < 14) return 0.9;
    if (h < 17) return 0.65;
    if (h < 22) return 1;
    return 0.5;
  }

  const puro = { medir, enMetro, proyectar, viaDe, anotar, avanzar, animacionDeLaHora };
  if (typeof document === 'undefined') {
    globalThis.SeviVivoAnimado = { puro };
    return;
  }

  // --- Estado -------------------------------------------------------------

  const lluvia = window.SeviVivoLluvia;
  let map = null;
  let lienzo = null;
  let ctx = null;
  let ancho = 0;
  let alto = 0;
  let encendido = false;
  let puedeSeguir = () => true;
  let ver = { trenes: true, ambiente: true, vehiculos: true, lluvia: true, incidencias: true, terremotos: true };
  let vias = null;
  let rio = null;
  let pendientes = null;
  let trenes = [];
  let ondas = [];
  let gente = [];
  let barcos = [];
  let coches = [];
  let mojado = 0;
  let seguido = null;
  let cuadro = 0;
  let ultimo = 0;

  // Se preguntan por cada figura y cuadro: una sola consulta, que se mantiene
  // al día sola.
  const menosMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
  const temaOscuro = matchMedia('(prefers-color-scheme: dark)');
  const quieto = () => menosMovimiento.matches;
  const oscuro = () => temaOscuro.matches;
  const azar = (a, b) => a + Math.random() * (b - a);
  const uno = (l) => l[Math.floor(Math.random() * l.length)];
  const segundos = () => performance.now() / 1000;

  function horaEnSevilla() {
    return Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23',
    }).format(new Date()));
  }

  /// Metros por píxel: el tamaño y el paso de las figuras van en píxeles.
  const escala = () => 78271.5 * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** map.getZoom();
  /// Entre dos zooms, de un tamaño a otro.
  function segunZoom(z0, v0, z1, v1) {
    const f = Math.max(0, Math.min(1, (map.getZoom() - z0) / (z1 - z0)));
    return v0 + (v1 - v0) * f;
  }
  const px = (p) => map.project(p);
  const dentro = (p, margen) => p.x > -margen && p.y > -margen && p.x < ancho + margen && p.y < alto + margen;

  // --- Gente --------------------------------------------------------------

  const ROPA = ['#E53935', '#1E88E5', '#FDD835', '#8E24AA', '#00897B', '#FB8C00', '#EC407A', '#5C6BC0', '#FFFFFF', '#43A047'];
  const PIEL = ['#F3C9A5', '#E0AC7E', '#B97A4B', '#7B4B2A'];
  const PELO = ['#3E2723', '#1B1B1B', '#8D5524', '#D7B46A', '#BDBDBD'];
  const PANTALON = ['#37474F', '#263238', '#5D4037', '#3949AB'];
  const PERRO = ['#8D6E63', '#4E342E', '#EFEBE9', '#D7A86E'];

  const nudo = (p) => p[0].toFixed(4) + ',' + p[1].toFixed(4);

  /// Una red por la que moverse: las líneas que se ven de esas clases, de las
  /// teselas que ya están bajadas (no cuesta ni una petición), y qué líneas
  /// empiezan o acaban en cada nudo. En las de un solo sentido solo se entra
  /// por el principio.
  function buscarRed(filtro) {
    const red = { lineas: [], cruces: new Map() };
    if (!map.getSource('openmaptiles')) return red;
    const b = map.getBounds();
    const minimo = escala() * 14;
    const vistas = new Set();
    map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation', filter: filtro }).forEach((f) => {
      const g = f.geometry;
      const partes = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      partes.forEach((c) => {
        const clave = nudo(c[0]) + nudo(c[c.length - 1]) + c.length;
        if (c.length < 2 || vistas.has(clave) || !c.some((p) => b.contains(p))) return;
        vistas.add(clave);
        const l = medir(c);
        if (l.largo < 8) return;
        l.clase = f.properties.class;
        l.unico = f.properties.oneway === 1;
        l.corta = l.largo < minimo;
        red.lineas.push(l);
        [[c[0], 1], [c[c.length - 1], -1]].forEach(([p, sentido]) => {
          if (l.unico && sentido < 0) return;
          const k = nudo(p);
          if (!red.cruces.has(k)) red.cruces.set(k, []);
          red.cruces.get(k).push({ l, sentido });
        });
      });
    });
    return red;
  }

  const ANDANDO = ['all', ['==', ['get', 'class'], 'path'],
    ['in', ['get', 'subclass'], ['literal', ['pedestrian', 'footway', 'path']]]];
  const NINGUNA = { lineas: [], cruces: new Map() };
  let calles = NINGUNA;

  /// Una línea al azar, con más papeletas cuanto más larga (y más `peso`).
  function sorteo(lineas, peso) {
    const total = lineas.reduce((n, l) => n + l.largo * peso(l), 0);
    return () => {
      let x = Math.random() * total;
      return lineas.find((l) => (x -= l.largo * peso(l)) <= 0) || lineas[0];
    };
  }

  function persona(l, s, sentido) {
    return {
      l, s, sentido, lado: azar(-0.15, 0.15), paso: azar(5, 9), fase: azar(0, 6), nace: segundos(),
      ropa: uno(ROPA), piel: uno(PIEL), pelo: uno(PELO), pantalon: uno(PANTALON), talla: azar(0.9, 1.1),
      perro: Math.random() < 0.12 ? uno(PERRO) : null, bolso: Math.random() < 0.2,
      paraguas: Math.random() < 0.8 ? uno(ROPA) : null,
    };
  }

  /// Reparte la gente por metros de calle: más en una avenida que en un
  /// callejón. De vez en cuando, en pareja.
  function poblar() {
    calles = ver.ambiente && map.getZoom() >= ZOOM_GENTE ? buscarRed(ANDANDO) : NINGUNA;
    const b = map.getBounds();
    gente = calles.lineas.length ? gente.filter((g) => b.contains(enMetro(g.l, g.s))) : [];
    const largas = calles.lineas.filter((l) => !l.corta);
    const total = largas.reduce((n, l) => n + l.largo, 0);
    if (!total) return;
    const cabida = Math.min(ancho < 700 ? 46 : 90, total / escala() / 45);
    const cuantos = Math.round(cabida * animacionDeLaHora(horaEnSevilla()) * (mojado ? 0.6 : 1));
    const sacar = sorteo(largas, () => 1);
    gente.length = Math.min(gente.length, cuantos);
    for (let intento = 0; gente.length < cuantos && intento < cuantos * 6; intento++) {
      const l = sacar();
      const s = Math.random() * l.largo;
      if (!b.contains(enMetro(l, s))) continue;
      const p = persona(l, s, Math.random() < 0.5 ? 1 : -1);
      gente.push(p);
      if (Math.random() < 0.3 && gente.length < cuantos) {
        gente.push(Object.assign(persona(l, s, p.sentido), { paso: p.paso, lado: p.lado + 0.5, perro: null }));
      }
    }
  }

  function andar(g, dt, mpp) {
    g.s += g.sentido * g.paso * mpp * dt;
    if (g.s > 0 && g.s < g.l.largo) return;
    // Al final de la calle, sigue por otra que empiece ahí; si no hay, se da
    // la vuelta.
    const fin = g.s <= 0 ? g.l.puntos[0] : g.l.puntos[g.l.puntos.length - 1];
    const otras = (calles.cruces.get(nudo(fin)) || []).filter((c) => c.l !== g.l);
    if (otras.length) {
      const c = uno(otras);
      g.l = c.l;
      g.sentido = c.sentido;
      g.s = c.sentido > 0 ? 0.01 : c.l.largo - 0.01;
    } else {
      g.sentido = -g.sentido;
      g.s = Math.max(0.01, Math.min(g.l.largo - 0.01, g.s));
    }
  }

  function bola(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }

  function raya(x1, y1, x2, y2, grosor, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function sombra(x, y, rx, ry) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 7);
    ctx.fill();
  }

  function pintarPersona(g, t, h) {
    const p = px(enMetro(g.l, g.s));
    if (!dentro(p, 20)) return null;
    const q = px(enMetro(g.l, g.s + g.sentido * 2 * escala()));
    const mira = q.x < p.x ? -1 : 1;
    const x = p.x + g.lado * h;
    const y = p.y + g.lado * h * 0.35;
    const a = h * g.talla;
    const zancada = Math.sin(t * g.paso * 1.1 + g.fase);
    const bote = Math.abs(zancada) * a * 0.04;
    ctx.globalAlpha = Math.min(1, (t - g.nace) * 1.5);
    ctx.lineCap = 'round';
    sombra(x, y, a * 0.24, a * 0.09);
    const cadera = y - a * 0.38 - bote;
    const hombro = y - a * 0.68 - bote;
    raya(x, cadera, x + zancada * a * 0.17, y, a * 0.13, g.pantalon);
    raya(x, cadera, x - zancada * a * 0.17, y, a * 0.13, g.pantalon);
    // El borde fino separa la ropa clara del suelo claro.
    raya(x, cadera, x, hombro, a * 0.36, oscuro() ? 'rgba(0,0,0,0.55)' : 'rgba(38,50,56,0.5)');
    raya(x, cadera, x, hombro, a * 0.27, g.ropa);
    raya(x, hombro + a * 0.04, x - zancada * a * 0.2, cadera + a * 0.02, a * 0.09, g.piel);
    if (g.bolso) bola(x - mira * a * 0.2, cadera, a * 0.1, '#6D4C41');
    const cabeza = hombro - a * 0.2;
    bola(x - mira * a * 0.02, cabeza - a * 0.03, a * 0.17, g.pelo);
    bola(x + mira * a * 0.04, cabeza + a * 0.02, a * 0.135, g.piel);
    if (mojado && g.paraguas) {
      const cy = cabeza - a * 0.28;
      raya(x + mira * a * 0.16, cadera - a * 0.1, x + mira * a * 0.08, cy - a * 0.2, a * 0.05, '#455A64');
      ctx.fillStyle = g.paraguas;
      ctx.strokeStyle = 'rgba(38,50,56,0.5)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(x + mira * a * 0.08, cy + a * 0.04, a * 0.46, a * 0.34, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (g.perro) pintarPerro(g, x + mira * a * 0.85, y + 1, a, mira, t);
    ctx.globalAlpha = 1;
  }

  function pintarPerro(g, x, y, a, mira, t) {
    const pata = Math.sin(t * g.paso * 2 + g.fase) * a * 0.09;
    raya(x - mira * a * 0.8, y - a * 0.42, x, y - a * 0.27, 0.6, 'rgba(90,90,90,0.8)');
    sombra(x, y, a * 0.24, a * 0.07);
    [-0.14, 0.12].forEach((d, i) => raya(x + d * a, y - a * 0.16, x + d * a + (i ? pata : -pata), y, a * 0.07, g.perro));
    raya(x - a * 0.15, y - a * 0.2, x + a * 0.14, y - a * 0.2, a * 0.17, g.perro);
    raya(x - mira * a * 0.2, y - a * 0.22, x - mira * a * 0.3, y - a * 0.36 + pata * 0.6, a * 0.06, g.perro);
    bola(x + mira * a * 0.25, y - a * 0.3, a * 0.11, g.perro);
  }

  // --- Coches, furgonetas, autobuses, camiones y motos --------------------

  // Cuántos van por cada tipo de vía y a qué paso (píxeles por segundo).
  const VIAS = {
    motorway: { peso: 3, paso: 30 }, trunk: { peso: 2.4, paso: 26 }, primary: { peso: 2, paso: 19 },
    secondary: { peso: 1.3, paso: 16 }, tertiary: { peso: 0.8, paso: 13 },
  };
  const RODANDO = ['in', ['get', 'class'], ['literal', Object.keys(VIAS)]];
  const CARROCERIA = ['#E53935', '#1E88E5', '#FAFAFA', '#FAFAFA', '#90A4AE', '#546E7A', '#FDD835', '#43A047', '#37474F'];
  let carreteras = NINGUNA;

  /// Largo y ancho respecto a un coche.
  const TIPOS = { coche: [1, 1], moto: [0.6, 0.5], furgoneta: [1.25, 1.1], bus: [2.1, 1.2], camion: [2.3, 1.2] };

  function coche(l, s, sentido) {
    const n = Math.random();
    const fuera = l.clase === 'motorway' || l.clase === 'trunk';
    const tipo = n < 0.66 ? 'coche' : n < 0.75 ? (fuera ? 'camion' : 'moto') : n < 0.86 ? 'furgoneta'
      : n < 0.93 ? (fuera ? 'camion' : 'bus') : 'coche';
    return {
      l, s, sentido, tipo, color: tipo === 'bus' ? '#E64A19' : tipo === 'camion' ? uno(['#1565C0', '#00897B', '#C62828', '#F9A825']) : uno(CARROCERIA),
      prisa: azar(0.8, 1.2), marcha: 1, nace: segundos(), muere: 0, angulo: null,
    };
  }

  function ponerCoches() {
    carreteras = ver.vehiculos ? buscarRed(RODANDO) : NINGUNA;
    const b = map.getBounds();
    coches = carreteras.lineas.length ? coches.filter((c) => b.contains(enMetro(c.l, c.s))) : [];
    const largas = carreteras.lineas.filter((l) => !l.corta);
    if (!largas.length) return;
    const metrosDeVia = largas.reduce((n, l) => n + l.largo, 0);
    const cabida = Math.min(ancho < 700 ? 50 : 110, metrosDeVia / escala() / 60);
    const cuantos = Math.round(cabida * animacionDeLaHora(horaEnSevilla()));
    coches.length = Math.min(coches.length, cuantos);
    const sacar = sorteo(largas, (l) => VIAS[l.clase].peso);
    for (let i = 0; coches.length < cuantos && i < cuantos * 6; i++) {
      const l = sacar();
      const s = Math.random() * l.largo;
      if (b.contains(enMetro(l, s))) coches.push(coche(l, s, l.unico || Math.random() < 0.5 ? 1 : -1));
    }
  }

  function rodar(c, dt, t, mpp) {
    if (c.muere) return;
    const p = enMetro(c.l, c.s);
    // Donde la DGT marca una incidencia, se va despacio.
    const atasco = ondas.some((o) => o.capa === 'incidencias' && metros(o.punto, p) < Math.max(500, 30 * mpp));
    const quiere = (atasco ? 0.2 : 1) * (mojado ? 0.8 : 1);
    c.marcha += (quiere - c.marcha) * Math.min(1, dt * 1.5);
    c.s += c.sentido * VIAS[c.l.clase].paso * segunZoom(9.5, 0.3, 14, 1) * c.prisa * c.marcha * mpp * dt;
    if (c.s > 0 && c.s < c.l.largo) return;
    const fin = c.s <= 0 ? c.l.puntos[0] : c.l.puntos[c.l.puntos.length - 1];
    const otras = (carreteras.cruces.get(nudo(fin)) || []).filter((o) => o.l !== c.l);
    const sigue = otras.length ? uno(otras) : engancharse(c, fin);
    if (!sigue) {
      c.muere = t;
      return;
    }
    c.l = sigue.l;
    c.sentido = sigue.sentido;
    c.s = sigue.s == null ? (sigue.sentido > 0 ? 0.01 : sigue.l.largo - 0.01) : sigue.s;
  }

  /// En el borde de una tesela (o en una incorporación) la carretera sigue en
  /// otra línea que no empieza justo ahí: la que pase a menos de 15 m y lleve
  /// el mismo rumbo.
  function engancharse(c, fin) {
    const atras = enMetro(c.l, c.s <= 0 ? 15 : c.l.largo - 15);
    const rumbo = Math.atan2((fin[1] - atras[1]) * KY, (fin[0] - atras[0]) * KX);
    for (const l of carreteras.lineas) {
      if (l === c.l) continue;
      const q = proyectar(l, fin);
      if (q.d > 15) continue;
      for (const sentido of l.unico ? [1] : [1, -1]) {
        if (sentido > 0 ? l.largo - q.s < 25 : q.s < 25) continue;
        const a = enMetro(l, q.s);
        const b = enMetro(l, q.s + sentido * 20);
        const giro = Math.atan2((b[1] - a[1]) * KY, (b[0] - a[0]) * KX) - rumbo;
        if (Math.cos(giro) > 0.75) return { l, sentido, s: q.s + sentido * 0.01 };
      }
    }
    return null;
  }

  function pintarCoche(c, t, mpp, luces) {
    const p = px(enMetro(c.l, c.s));
    if (!dentro(p, 20)) return;
    const q = px(enMetro(c.l, c.s + c.sentido * 4 * mpp));
    // El giro se suaviza: en una esquina no salta.
    if (Math.hypot(q.x - p.x, q.y - p.y) > 0.5) {
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      c.angulo = c.angulo == null ? a : c.angulo + Math.atan2(Math.sin(a - c.angulo), Math.cos(a - c.angulo)) * 0.35;
    }
    const [kl, km] = TIPOS[c.tipo];
    const l = segunZoom(9.5, 4.5, 16.5, 17) * kl;
    const m = segunZoom(9.5, 2.8, 16.5, 8) * km;
    ctx.save();
    ctx.globalAlpha = c.muere ? Math.max(0, 1 - (t - c.muere) * 2) : Math.min(1, (t - c.nace) * 2);
    ctx.translate(p.x, p.y);
    ctx.rotate(c.angulo || 0);
    // Por la derecha, salvo que la calzada ya sea de un solo sentido.
    if (!c.l.unico) ctx.translate(0, m * 0.65);
    if (luces) {
      ctx.fillStyle = 'rgba(255,236,170,0.28)';
      ctx.beginPath();
      ctx.moveTo(l / 2, -m * 0.3);
      ctx.lineTo(l / 2 + m * 2.6, -m * 0.9);
      ctx.lineTo(l / 2 + m * 2.6, m * 0.9);
      ctx.lineTo(l / 2, m * 0.3);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    caja(-l / 2 + 0.4, -m / 2 + 1, l, m, m * 0.3);
    ctx.fill();
    ctx.strokeStyle = oscuro() ? 'rgba(0,0,0,0.6)' : 'rgba(38,50,56,0.6)';
    ctx.lineWidth = 0.8;
    const pieza = (x, w, color, alto2) => {
      ctx.fillStyle = color;
      caja(x, -(alto2 || m) / 2, w, alto2 || m, m * 0.3);
      ctx.fill();
      ctx.stroke();
    };
    if (c.tipo === 'moto') {
      pieza(-l / 2, l, '#263238', m * 0.6);
      bola(0, 0, m * 0.5, c.color);
    } else if (c.tipo === 'camion') {
      pieza(-l / 2, l * 0.68, '#ECEFF1');
      pieza(l * 0.22, l * 0.28, c.color);
    } else {
      pieza(-l / 2, l, c.color);
      // Los detalles, solo cuando se ven.
      if (l > 7) {
        ctx.fillStyle = 'rgba(38,50,56,0.85)';
        if (c.tipo === 'bus') {
          ctx.fillRect(l * 0.4, -m * 0.36, l * 0.05, m * 0.72);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(-l * 0.38, -m * 0.2, l * 0.3, m * 0.4);
          ctx.fillRect(l * 0.04, -m * 0.2, l * 0.24, m * 0.4);
        } else {
          ctx.fillRect(l * 0.12, -m * 0.36, l * 0.14, m * 0.72);
          ctx.fillRect(-l * 0.36, -m * 0.32, l * 0.1, m * 0.64);
        }
      }
    }
    if (luces || c.marcha < 0.5) {
      ctx.fillStyle = '#FF1744';
      ctx.fillRect(-l / 2 - 0.3, -m * 0.42, 1.2, m * 0.24);
      ctx.fillRect(-l / 2 - 0.3, m * 0.18, 1.2, m * 0.24);
    }
    ctx.restore();
  }

  // --- Barcos -------------------------------------------------------------

  function botar() {
    // Los cruceros y las piraguas salen de día.
    const h = horaEnSevilla();
    barcos = !rio || h < 9 || h >= 23 ? [] : [
      { s: rio.largo * 0.2, sentido: 1, paso: 4.5, tipo: 'crucero', lado: 3 },
      { s: rio.largo * 0.75, sentido: -1, paso: 4, tipo: 'crucero', lado: -3 },
    ];
    if (rio && h >= 9 && h < 20) {
      barcos.push({ s: rio.largo * 0.5, sentido: 1, paso: 7, tipo: 'piragua', lado: -4 },
        { s: rio.largo * 0.35, sentido: -1, paso: 6.5, tipo: 'piragua', lado: 4 });
    }
  }

  function pintarBarco(b, t, mpp) {
    const p = px(enMetro(rio, b.s));
    if (!dentro(p, 60)) return;
    const q = px(enMetro(rio, b.s + b.sentido * 12 * mpp));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
    ctx.translate(0, b.lado * segunZoom(13, 0.5, 16, 3));
    const l = segunZoom(12.7, 13, 16, 34) * (b.tipo === 'crucero' ? 1 : 0.6);
    const m = l * (b.tipo === 'crucero' ? 0.3 : 0.14);
    // La estela, que se abre por detrás.
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const f = ((t * 0.5 + i / 3) % 1);
      const x = -l * 0.5 - f * l * 0.9;
      const a = m * (0.4 + f * 0.9);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - f)).toFixed(2) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - a * 0.6, -a);
      ctx.lineTo(x, 0);
      ctx.lineTo(x - a * 0.6, a);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(l * 0.55, 0);
    ctx.quadraticCurveTo(l * 0.3, -m, -l * 0.45, -m * 0.8);
    ctx.lineTo(-l * 0.45, m * 0.8);
    ctx.quadraticCurveTo(l * 0.3, m, l * 0.55, 0);
    ctx.fillStyle = b.tipo === 'crucero' ? '#FFFFFF' : '#F9A825';
    ctx.strokeStyle = 'rgba(20,50,70,0.55)';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    if (b.tipo === 'crucero') {
      ctx.fillStyle = '#00897B';
      ctx.fillRect(-l * 0.34, -m * 0.48, l * 0.52, m * 0.96);
    } else {
      const r = Math.sin(t * 4) * l * 0.12;
      raya(r, -m * 2.6, -r, m * 2.6, 1.2, '#5D4037');
      bola(0, 0, m * 0.8, '#E53935');
    }
    ctx.restore();
  }

  // --- Trenes -------------------------------------------------------------

  /// Dónde está un tren a `m` metros por delante (o por detrás) de su cabeza.
  function sitioTren(e, m) {
    return e.via ? enMetro(vias[e.via], e.s + (e.sentido || 1) * m) : e.punto;
  }

  function caja(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  function pintarTren(e, t, mpp) {
    const p = px(sitioTren(e, 0));
    e.px = null;
    if (!dentro(p, 90)) return;
    const l = segunZoom(9, 9, 16, 30);
    const m = segunZoom(9, 6.5, 16, 14);
    const color = e.dato.cancelado ? '#757575' : RENFE;
    const marcha = e.via && e.sentido && !e.parado;
    const tarde = e.dato.retraso >= 5;

    // La estela: la vía encendida por donde acaba de pasar.
    if (marcha) {
      ctx.lineCap = 'round';
      const trozos = 8;
      let a = px(sitioTren(e, -2.6 * l * mpp));
      for (let i = 1; i <= trozos; i++) {
        const b = px(sitioTren(e, -(2.6 * l + i * l * 0.55) * mpp));
        ctx.globalAlpha = 0.5 * (1 - i / (trozos + 1));
        raya(a.x, a.y, b.x, b.y, m * 0.6, color);
        a = b;
      }
      ctx.globalAlpha = 1;
    }
    // Tres coches, cada uno con el giro de su trozo de vía.
    const coches = [];
    for (let i = 0; i < 3; i++) {
      const delante = px(sitioTren(e, -(i * (l + 1.5)) * mpp));
      const detras = px(sitioTren(e, -(i * (l + 1.5) + l) * mpp));
      const recto = Math.hypot(delante.x - detras.x, delante.y - detras.y) > l * 0.3;
      coches.push(recto
        ? { x: (delante.x + detras.x) / 2, y: (delante.y + detras.y) / 2, a: Math.atan2(delante.y - detras.y, delante.x - detras.x) }
        // En la cabecera de la línea (o sin vía conocida) no hay por dónde
        // doblar: en fila.
        : { x: p.x - i * (l + 1.5) - l / 2, y: p.y, a: 0 });
    }
    if (marcha && oscuro()) pintarFaro(coches[0], l, m);
    coches.forEach((c, i) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.a);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      caja(-l / 2 + 0.5, -m / 2 + 2, l, m, m * 0.35);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = tarde ? '#FFB300' : color;
      ctx.lineWidth = tarde ? 2.5 : 1.6;
      caja(-l / 2, -m / 2, l, m, i === 0 ? m * 0.45 : m * 0.25);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      if (i === 1) {
        ctx.fillRect(-l * 0.38, -m * 0.14, l * 0.76, m * 0.28);
      } else {
        // Las cabinas, rojas: la de delante con el parabrisas.
        const s = i === 0 ? 1 : -1;
        caja(s > 0 ? -l * 0.05 : -l * 0.5 + 0.8, -m / 2 + 0.8, l * 0.55 - 0.8, m - 1.6, m * 0.35);
        ctx.fill();
        ctx.fillStyle = '#263238';
        ctx.fillRect(s > 0 ? l * 0.22 : -l * 0.32, -m * 0.28, l * 0.1, m * 0.56);
      }
      ctx.restore();
    });
    e.px = coches;

    // La etiqueta con la línea, siempre derecha.
    const texto = e.dato.linea || 'Tren';
    const c = coches[0];
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    const w = ctx.measureText(texto).width + 10;
    const y = c.y - m - 17;
    ctx.fillStyle = color;
    caja(c.x - w / 2, y, w, 16, 8);
    ctx.fill();
    ctx.strokeStyle = tarde ? '#FFB300' : '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, c.x, y + 8.5);
  }

  function pintarFaro(c, l, m) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    const g = ctx.createLinearGradient(l / 2, 0, l * 2.2, 0);
    g.addColorStop(0, 'rgba(255,236,170,0.5)');
    g.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(l / 2, -m * 0.25);
    ctx.lineTo(l * 2.2, -m * 1.1);
    ctx.lineTo(l * 2.2, m * 1.1);
    ctx.lineTo(l / 2, m * 0.25);
    ctx.fill();
    ctx.restore();
  }

  // --- Ondas (incidencias y terremotos) -----------------------------------

  function pintarOnda(o, t) {
    if (!ver[o.capa]) return;
    const p = px(o.punto);
    if (!dentro(p, 40)) return;
    const f = (t * 0.5 + o.fase) % 1;
    ctx.globalAlpha = 0.6 * (1 - f);
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, o.radio + f * 16, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // --- El bucle -----------------------------------------------------------

  function medirLienzo() {
    const c = map.getContainer();
    const d = Math.min(2, window.devicePixelRatio || 1);
    ancho = c.clientWidth;
    alto = c.clientHeight;
    lienzo.width = Math.round(ancho * d);
    lienzo.height = Math.round(alto * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function dibujar() {
    if (!encendido) return;
    const t = segundos();
    const mpp = escala();
    ctx.clearRect(0, 0, ancho, alto);
    const cerca = map.getZoom() >= ZOOM_GENTE;
    const c = map.getCenter();
    mojado = ver.lluvia ? lluvia.en(c.lng, c.lat) : 0;
    if (ver.vehiculos && !quieto()) {
      const luces = oscuro() || mojado > 0;
      coches.forEach((x) => pintarCoche(x, t, mpp, luces));
    }
    if (!quieto()) ondas.forEach((o) => pintarOnda(o, t));
    if (cerca && !quieto()) barcos.forEach((b) => pintarBarco(b, t, mpp));
    if (ver.ambiente && cerca && !quieto()) {
      const h = segunZoom(13, 12, 16.5, 25);
      gente.forEach((g) => pintarPersona(g, t, h));
    }
    if (ver.trenes && vias) trenes.forEach((e) => pintarTren(e, t, mpp));
    if (!ver.lluvia) return;
    if (map.getZoom() < ZOOM_LLUVIA) {
      lluvia.pintarNubes(ctx, px, dentro, quieto() ? 0.5 : t, segunZoom(8, 11, 12, 22), oscuro());
    } else if (mojado && !quieto()) {
      lluvia.pintarLluvia(ctx, ancho, alto, t, mojado, oscuro());
    }
  }

  function mover(dt) {
    const t = segundos();
    const mpp = escala();
    if (vias) trenes.forEach((e) => { if (e.via) avanzar(e, dt, t, vias[e.via].largo); });
    if (ver.vehiculos) {
      coches.forEach((c) => rodar(c, dt, t, mpp));
      // El que se queda sin carretera se desvanece y sale otro por otro lado.
      if (coches.some((c) => c.muere && t - c.muere > 0.5)) {
        const vivos = carreteras.lineas.filter((l) => !l.corta);
        const sacar = sorteo(vivos, (l) => VIAS[l.clase].peso);
        coches = coches.map((c) => {
          if (!c.muere || t - c.muere <= 0.5) return c;
          const l = sacar();
          return coche(l, Math.random() * l.largo, l.unico || Math.random() < 0.5 ? 1 : -1);
        });
      }
    }
    if (map.getZoom() >= ZOOM_GENTE) {
      if (ver.ambiente) gente.forEach((g) => andar(g, dt, mpp));
      barcos.forEach((b) => {
        b.s += b.sentido * b.paso * mpp * dt;
        if (b.s < 0 || b.s > rio.largo) {
          b.sentido = -b.sentido;
          b.s = Math.max(0, Math.min(rio.largo, b.s));
        }
      });
    }
  }

  function vuelta(ms) {
    cuadro = 0;
    if (!encendido || quieto() || document.visibilityState !== 'visible' || !puedeSeguir()) return;
    cuadro = requestAnimationFrame(vuelta);
    const cada = seguido || map.getZoom() >= ZOOM_GENTE ? 33 : 50;
    // El margen evita que una pantalla de 60 Hz se quede en 20 cuadros.
    if (ms - ultimo < cada - 4) return;
    // Tras una pausa (otra pestaña) se sigue donde estaba, sin dar un salto.
    const dt = Math.min(0.25, (ms - ultimo) / 1000);
    ultimo = ms;
    mover(dt);
    const e = seguido && trenes.find((x) => x.id === seguido);
    // Al mover el mapa, su `render` ya dibuja.
    if (e && !map.isEasing()) map.setCenter(sitioTren(e, 0));
    else dibujar();
  }

  function arrancar() {
    if (!encendido || !map) return;
    if (quieto()) dibujar();
    else if (!cuadro) cuadro = requestAnimationFrame(vuelta);
  }

  function ponerTrenes(lista) {
    if (!vias) { pendientes = lista; return; }
    const antes = new Map(trenes.map((e) => [e.id, e]));
    const t = segundos();
    trenes = lista.map((x) => {
      const e = anotar(antes.get(x.id), x, vias, t);
      if (quieto()) e.s = e.sDato;
      return e;
    });
    if (seguido && !trenes.some((e) => e.id === seguido)) seguido = null;
    arrancar();
  }

  let viasPedidas = null;
  function cargarVias() {
    if (!viasPedidas) {
      viasPedidas = fetch('/mapa/vias.json').then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then((d) => {
        rio = medir(d.rio);
        botar();
        vias = Object.fromEntries(Object.entries(d.lineas).map(([k, p]) => [k, medir(p)]));
        return d;
      }).catch(() => {
        // Sin vías, los trenes salen igual, quietos en su último dato.
        viasPedidas = null;
        vias = {};
        return null;
      }).then((d) => {
        if (pendientes) ponerTrenes(pendientes);
        pendientes = null;
        return d;
      });
    }
    return viasPedidas;
  }

  let esperaGente = null;
  function repoblar() {
    clearTimeout(esperaGente);
    esperaGente = setTimeout(() => {
      if (!encendido || quieto()) return;
      poblar();
      ponerCoches();
    }, 150);
  }

  const alMover = () => dibujar();
  const alMedir = () => { medirLienzo(); dibujar(); };
  const soltar = () => { seguido = null; };

  window.SeviVivoAnimado = {
    puro,
    cargarVias,
    encender(m, opciones) {
      if (encendido) return;
      map = m;
      puedeSeguir = opciones.puedeSeguir;
      encendido = true;
      if (!lienzo) {
        lienzo = document.createElement('canvas');
        lienzo.className = 'vivo-lienzo';
        lienzo.setAttribute('aria-hidden', 'true');
        ctx = lienzo.getContext('2d');
      }
      // Justo encima del mapa y debajo de las fichas y los marcadores.
      map.getCanvas().after(lienzo);
      medirLienzo();
      map.on('render', alMover);
      map.on('resize', alMedir);
      map.on('idle', repoblar);
      map.on('dragstart', soltar);
      cargarVias();
      botar();
      repoblar();
      arrancar();
    },
    apagar() {
      if (!encendido) return;
      encendido = false;
      seguido = null;
      cancelAnimationFrame(cuadro);
      cuadro = 0;
      clearTimeout(esperaGente);
      map.off('render', alMover);
      map.off('resize', alMedir);
      map.off('idle', repoblar);
      map.off('dragstart', soltar);
      lienzo.remove();
      gente = [];
      coches = [];
      trenes = [];
    },
    arrancar,
    ponerTrenes,
    /// `[{ punto, color, capa, radio }]`: lo que late para que se vea.
    ponerOndas(lista) {
      ondas = lista.map((o, i) => Object.assign({ fase: (i * 0.37) % 1 }, o));
    },
    verCapas(v) {
      const faltan = (v.ambiente && !ver.ambiente) || (v.vehiculos && !ver.vehiculos);
      ver = v;
      if (encendido && faltan) repoblar();
      dibujar();
    },
    /// El tren que hay bajo un punto de la pantalla, con su sitio.
    trenEn(p, margen) {
      if (!encendido || !ver.trenes) return null;
      const e = trenes.find((x) => x.px && x.px.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < margen));
      return e ? { id: e.id, dato: e.dato, lngLat: sitioTren(e, 0) } : null;
    },
    /// La cámara va con el tren hasta que se arrastra el mapa.
    seguir(id) {
      const e = trenes.find((x) => x.id === id);
      if (!e) return;
      seguido = id;
      map.easeTo({ center: sitioTren(e, 0), zoom: Math.max(14.5, map.getZoom()), duration: quieto() ? 0 : 900 });
      arrancar();
    },
    // Para las pruebas y para mirar cuánto hay pintado.
    estado: () => ({ trenes: trenes.length, gente: gente.length, coches: coches.length, mojado, barcos: barcos.length, animando: !!cuadro, seguido }),
  };
})();
