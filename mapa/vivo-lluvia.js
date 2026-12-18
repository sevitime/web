// La lluvia de «En vivo» (18-dic-2026): dónde llueve ahora en la provincia y
// cómo se pinta. La usa `mapa/vivo-animado.js`, que pone el lienzo.
//
//  * **Es un dato**: Open-Meteo, la misma fuente que el tiempo de Explorar,
//    en una rejilla de puntos y en una sola petición cada 15 min (lo que tarda
//    en cambiar). Es la estimación de un modelo, no un radar.
//  * De lejos, una nube con gotas sobre cada zona donde llueve. De cerca,
//    llueve en la pantalla entera si llueve en lo que se está mirando, con la
//    fuerza y la inclinación del viento de ahí.
//  * Las gotas no guardan estado: su sitio sale de la hora. Cuesta muy poco.
(function () {
  'use strict';

  const CADA_MS = 15 * 60000;
  const LAT0 = 36.85;
  const LON0 = -6.45;
  const PASO_LAT = 0.26;
  const PASO_LON = 0.34;
  const N = 6;

  /// Los puntos de la rejilla, por filas de sur a norte.
  function rejilla() {
    const p = [];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) p.push([LON0 + j * PASO_LON, LAT0 + i * PASO_LAT]);
    }
    return p;
  }

  /// De lo que dice Open-Meteo de un punto → milímetros por hora. El código
  /// de lluvia manda aunque la cantidad venga redondeada a casi nada.
  function fuerza(actual) {
    const c = actual.weather_code;
    const codigo = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
    const mmh = (actual.precipitation || 0) * 3600 / (actual.interval || 900);
    if (!codigo && mmh < 0.3) return 0;
    return Math.max(0.3, mmh);
  }

  /// La lluvia en cualquier punto, entre los cuatro de la rejilla que lo rodean.
  function interpolar(valores, lon, lat) {
    const x = Math.max(0, Math.min(N - 1.001, (lon - LON0) / PASO_LON));
    const y = Math.max(0, Math.min(N - 1.001, (lat - LAT0) / PASO_LAT));
    const i = Math.floor(y);
    const j = Math.floor(x);
    const fx = x - j;
    const fy = y - i;
    const v = (a, b) => valores[a * N + b] || 0;
    const total = (v(i, j) * (1 - fx) + v(i, j + 1) * fx) * (1 - fy) +
      (v(i + 1, j) * (1 - fx) + v(i + 1, j + 1) * fx) * fy;
    return total < 0.15 ? 0 : total;
  }

  const puro = { rejilla, fuerza, interpolar };
  if (typeof document === 'undefined') {
    globalThis.SeviVivoLluvia = { puro };
    return;
  }

  let mmh = [];
  let viento = 0;
  let pedida = 0;
  let nubes = [];

  function cargar() {
    if (Date.now() - pedida < CADA_MS) return Promise.resolve();
    pedida = Date.now();
    const p = rejilla();
    return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.map((x) => x[1].toFixed(2)) +
      '&longitude=' + p.map((x) => x[0].toFixed(2)) +
      '&current=precipitation,weather_code,wind_speed_10m,wind_direction_10m')
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => poner(d.map((x) => fuerza(x.current)), d.map((x) =>
        // Hacia dónde empuja, de oeste a este (la dirección es de dónde viene).
        -Math.sin(x.current.wind_direction_10m * Math.PI / 180) * x.current.wind_speed_10m)))
      // Si falla, se queda lo último y se reintenta en unos 2 min. Pasada una
      // hora ya no vale: mejor sin lluvia que una que ya paró.
      .catch(() => { pedida = Date.now() - CADA_MS + 120000; if (Date.now() - puesta > 3600e3) poner([], []); });
  }

  let puesta = 0;
  function poner(lluvias, vientos) {
    puesta = Date.now();
    mmh = lluvias;
    viento = vientos.length ? vientos.reduce((a, b) => a + b, 0) / vientos.length : 0;
    // Una nube cada media casilla, algo descolocadas para que no formen fila.
    nubes = [];
    if (!mmh.some((v) => v > 0)) return;
    for (let i = 0; i < N * 2 - 1; i++) {
      for (let j = 0; j < N * 2 - 1; j++) {
        const lon = LON0 + (j / 2 + azar(i * 31 + j) * 0.3 - 0.15) * PASO_LON;
        const lat = LAT0 + (i / 2 + azar(i * 17 + j * 7) * 0.3 - 0.15) * PASO_LAT;
        const f = interpolar(mmh, lon, lat);
        if (f) nubes.push({ punto: [lon, lat], f, fase: azar(i * 5 + j * 13) });
      }
    }
  }

  /// Siempre el mismo número «al azar» para la misma semilla.
  function azar(n) {
    const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return x - Math.floor(x);
  }

  const inclinacion = () => Math.max(-0.5, Math.min(0.5, viento / 60));

  function gota(ctx, x, y, largo, inc) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + largo * inc, y + largo);
  }

  function dibujoNube(ctx, r) {
    ctx.beginPath();
    ctx.arc(-r * 0.75, 0, r * 0.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(-r * 0.3, -r * 0.45, r * 0.55, Math.PI, Math.PI * 1.8);
    ctx.arc(r * 0.35, -r * 0.4, r * 0.48, Math.PI * 1.2, Math.PI * 1.95);
    ctx.arc(r * 0.8, 0, r * 0.5, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
  }

  /// De lejos: las nubes sobre las zonas donde llueve.
  function pintarNubes(ctx, proyectar, dentro, t, radio, oscuro) {
    const inc = inclinacion();
    nubes.forEach((n) => {
      const p = proyectar(n.punto);
      if (!dentro(p, radio * 3)) return;
      const r = radio * (0.85 + Math.min(0.5, n.f / 8));
      ctx.save();
      ctx.translate(p.x + Math.sin(t * 0.25 + n.fase * 6) * r * 0.35, p.y + Math.sin(t * 0.6 + n.fase * 9) * 1.5);
      const gotas = n.f < 1 ? 4 : n.f < 4 ? 6 : 9;
      ctx.strokeStyle = oscuro ? '#64B5F6' : '#1E88E5';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < gotas; i++) {
        const f = (t * (1.1 + azar(i) * 0.4) + azar(i + n.fase * 50)) % 1;
        ctx.globalAlpha = Math.sin(f * Math.PI);
        ctx.beginPath();
        gota(ctx, (((i + 0.5) / gotas) * 2 - 1) * r * 0.95 + f * r * inc, r * 0.4 + f * r * 1.2, r * 0.28, inc);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.94;
      const g = ctx.createLinearGradient(0, -r, 0, r * 0.5);
      g.addColorStop(0, oscuro ? '#B0BEC5' : '#FFFFFF');
      g.addColorStop(1, n.f < 4 ? (oscuro ? '#78909C' : '#B0BEC5') : '#607D8B');
      ctx.fillStyle = g;
      ctx.strokeStyle = oscuro ? 'rgba(15,28,26,0.6)' : 'rgba(69,90,100,0.45)';
      ctx.lineWidth = 1;
      dibujoNube(ctx, r);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  /// De cerca: llueve en toda la pantalla, con `f` milímetros por hora.
  function pintarLluvia(ctx, ancho, alto, t, f, oscuro) {
    const inc = inclinacion();
    const cuantas = Math.round((ancho * alto / 5200) * (f < 1 ? 0.55 : f < 4 ? 1 : 1.6));
    ctx.fillStyle = oscuro ? 'rgba(10,20,40,0.18)' : 'rgba(84,110,122,0.16)';
    ctx.fillRect(0, 0, ancho, alto);
    ctx.lineCap = 'round';
    ctx.strokeStyle = oscuro ? 'rgba(144,202,249,0.5)' : 'rgba(30,100,180,0.42)';
    // Dos tamaños: las de cerca, más largas y rápidas. Da profundidad.
    [[0.6, 9, 330, 1], [0.4, 16, 520, 1.5]].forEach(([parte, largo, prisa, grosor], capa) => {
      ctx.lineWidth = grosor;
      ctx.beginPath();
      for (let i = 0; i < cuantas * parte; i++) {
        const n = i + capa * 1000;
        const y = (azar(n) * (alto + 40) + t * prisa * (0.85 + azar(n + 7) * 0.3)) % (alto + 40) - 20;
        const x = (azar(n + 3) * ancho + y * inc + ancho) % ancho;
        gota(ctx, x, y, largo, inc);
      }
      ctx.stroke();
    });
    // Y salpican en el suelo.
    ctx.lineWidth = 1;
    for (let i = 0; i < cuantas * 0.35; i++) {
      const reloj = t * 1.6 + azar(i + 500);
      const vez = Math.floor(reloj);
      const a = reloj - vez;
      ctx.globalAlpha = 1 - a;
      ctx.beginPath();
      ctx.ellipse(azar(i * 3 + vez) * ancho, azar(i * 5 + vez * 2) * alto, 1 + a * 5, 0.5 + a * 2.2, 0, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  window.SeviVivoLluvia = {
    puro, cargar, poner, pintarNubes, pintarLluvia,
    en: (lon, lat) => (mmh.length ? interpolar(mmh, lon, lat) : 0),
    llueve: () => nubes.length > 0,
  };
})();
