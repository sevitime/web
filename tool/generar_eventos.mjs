// Una página propia por evento (`/evento/<nombre>/`, 19-dic-2026):
//
//   evento/<slug>/index.html   la ficha del evento
//   evento/indice.json         clave de la app → página
//   sitemap-eventos.xml        la lista de esas direcciones
//
// POR QUÉ. Hasta ahora un evento compartido desde la app abría
// `/eventos/?e=<clave>`, que pinta la lista entera y luego levanta una ventana
// con el evento. Para una persona funciona, pero Google solo ve una página
// vacía y WhatsApp enseña el título genérico de la agenda, no el del evento.
// Cada evento con su fichero tiene su nombre, su fecha, su lugar, su cartel y
// sus datos estructurados (schema.org/Event) escritos en el HTML; encima
// corre `evento/evento.js`, que añade «Voy», avisos, comentarios y compartir
// con las mismas funciones que la ventana de la lista (`eventos/comunidad.js`).
//
// La fuente es la foto diaria de eventos (`eventos-sevilla.json`, la misma
// que pinta `/eventos/`). No hay cron detrás: la foto cambia cada madrugada y
// estas páginas son ficheros estáticos. Regenerar antes de una fecha señalada
// o de vez en cuando, y siempre que se toque `evento/_plantilla.html`:
//
//   node tool/generar_eventos.mjs && node tool/versionar.mjs
//
// `node tool/generar_eventos.mjs --datos archivo.json` usa un fichero local
// en vez de bajarse la foto (para pruebas y para regenerar sin red).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import '../eventos/clave.js';

const { claveEvento, diaEnMadrid } = globalThis.SeviClave;

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(RAIZ, 'evento');
const MOLDE = join(CARPETA, '_plantilla.html');
export const SNAPSHOT_URL =
  'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/eventos-sevilla.json';

const FMT_DIA = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});
const FMT_HORA = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/// «Feria del Belén de la Catedral» → `feria-del-belen-de-la-catedral`.
export function slugDe(texto) {
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/g, '');
}

function escapar(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonSeguro(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function fechaDia(iso) {
  return FMT_DIA.format(new Date(iso));
}

function fechaHora(iso) {
  const h = FMT_HORA.format(new Date(iso));
  return h === '00:00' ? '' : h;
}

export function fechaLarga(e) {
  let s = fechaDia(e.inicio);
  const hora = fechaHora(e.inicio);
  if (hora) s += ' · ' + hora;
  if (e.fin && diaEnMadrid(e.fin) !== diaEnMadrid(e.inicio)) {
    s += ' – ' + fechaDia(e.fin);
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function descripcionCorta(e) {
  const limpio = String(e.descripcion || '').replace(/\s+/g, ' ').trim();
  const base = limpio || (e.nombre + ' en ' + (e.lugar || 'Sevilla') + ': ' + fechaLarga(e) + '.');
  if (base.length <= 155) return base;
  const corte = base.slice(0, 155);
  const espacio = corte.lastIndexOf(' ');
  return (espacio > 80 ? corte.slice(0, espacio) : corte).replace(/[.,;:!?]+$/, '') + '…';
}

export function imagenDe(e) {
  const img = e.imagen || e.imagenCard;
  if (!img) return 'https://sevitime.com/social.jpg';
  if (/^https?:\/\//i.test(img)) return img;
  if (img.startsWith('//')) return 'https:' + img;
  return 'https://sevitime.com' + (img.startsWith('/') ? img : '/' + img);
}

/// Los eventos que entran: los que aún no han terminado (se incluyen los que
/// empezaron antes y siguen en cartel) y en orden de fecha. Cada uno con su
/// `clave` y su `slug` sin repetir.
export function elegir(eventos, ahora = new Date()) {
  const vivos = eventos
    .filter((e) => e && e.nombre && e.inicio && !Number.isNaN(new Date(e.inicio).getTime()))
    .filter((e) => {
      const fin = e.fin ? new Date(e.fin) : null;
      if (fin && !Number.isNaN(fin.getTime())) return fin.getTime() > ahora.getTime();
      // Sin final, dura lo que el día: uno sin hora empieza «a las 00:00» y su
      // página desaparecía la misma mañana del concierto.
      return diaEnMadrid(e.inicio) >= diaEnMadrid(ahora);
    })
    .map((e) => ({ ...e, clave: claveEvento(e) }))
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio) ||
      String(a.nombre).localeCompare(String(b.nombre), 'es'));

  const base = vivos.map((e) => {
    const nombre = slugDe(e.nombre) || 'evento';
    return nombre + '-' + diaEnMadrid(e.inicio);
  });
  const contar = (xs) => {
    const m = new Map();
    for (const x of xs) m.set(x, (m.get(x) || 0) + 1);
    return m;
  };
  const veces = contar(base);
  const conLugar = vivos.map((e, i) => {
    if (veces.get(base[i]) === 1) return base[i];
    const lugar = slugDe(e.lugar || '');
    return lugar ? base[i] + '-' + lugar : base[i];
  });
  const vecesLugar = contar(conLugar);
  return vivos.map((e, i) => ({
    ...e,
    slug: vecesLugar.get(conLugar[i]) === 1
      ? conLugar[i]
      : conLugar[i] + '-' + slugDe(e.clave.replace(/[^a-zA-Z0-9]+/g, '-')),
  }));
}

function parrafos(descripcion) {
  return String(descripcion || '').trim().split(/\r?\n\s*\r?\n/)
    .filter((p) => p.trim())
    .map((p) => '<p>' + escapar(p.trim()).replace(/\n/g, '<br>') + '</p>')
    .join('\n      ');
}

function cartelDe(e) {
  const img = e.imagen || e.imagenCard;
  if (img) {
    const u = escapar(img);
    return `<figure class="evento-img-marco">\n      <img class="evento-img-fondo" src="${u}" alt="" aria-hidden="true">\n      <img class="evento-img" src="${u}" alt="">\n    </figure>`;
  }
  return `<div class="evento-img-vacia" aria-hidden="true">\n      <span class="evento-img-vacia-icono">${escapar(e.icono || '📅')}</span>\n      <span class="evento-img-vacia-tipo">${escapar(e.categoria || 'Evento')}</span>\n    </div>`;
}

/// El precio, solo si la descripción lo dice sin dudas: un párrafo que
/// empieza por «Gratis», por «12 €.» o por «De 16 a 27 €.».
/// Con «2 € adultos y 1 € niños», o si habla de gratis y de pago a la vez,
/// `null`: Google enseña este dato y es peor equivocarse que callarse.
export function precioDe(e) {
  const texto = String(e.descripcion || '');
  const num = (s) => Number(s.replace(',', '.'));
  const vistos = [];
  for (const linea of texto.split('\n')) {
    const p = linea.trim().replace(/^Precio:\s*/i, '');
    if (/^(gratis|gratuit[oa]|entrada gratuita|¡?entrada libre)(?![\wáéíóú])/i.test(p)) {
      vistos.push({ min: 0, max: 0 });
      continue;
    }
    const uno = p.match(/^(\d+(?:,\d{1,2})?)\s*€(?:\.(?:\s|$)|$)/);
    const dos = p.match(/^De (\d+(?:,\d{1,2})?) a (\d+(?:,\d{1,2})?)\s*€(?:\.(?:\s|$)|$)/i);
    if (uno) vistos.push({ min: num(uno[1]), max: num(uno[1]) });
    else if (dos) vistos.push({ min: num(dos[1]), max: num(dos[2]) });
  }
  if (vistos.length !== 1) return null;
  const [v] = vistos;
  if (v.max > 0 && /gratis|gratuit|entrada libre/i.test(texto)) return null;
  // Otro importe en el texto: habría que saber cuál es la entrada.
  const importes = texto.match(/\d\s*(€|euros)/gi) || [];
  if (importes.length > (/(^|\D)0\s*€/.test(texto) || v.max > 0 ? 1 : 0)) return null;
  return v;
}

/// «Programado», salvo que el nombre o la descripción digan que se ha
/// cancelado o aplazado: ahí se calla en vez de adivinar cuál de los dos es.
export function estadoDe(e) {
  const texto = [e.nombre, e.descripcion].join(' ');
  return /cancelad|aplazad|suspendid|pospuest/i.test(texto) ? null : 'https://schema.org/EventScheduled';
}

export function datosEstructurados(e, canonical, fecha) {
  const ev = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.nombre,
    startDate: fechaHora(e.inicio) ? e.inicio : diaEnMadrid(e.inicio),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: canonical,
    location: {
      '@type': 'Place',
      name: e.lugar || 'Sevilla',
      address: {
        '@type': 'PostalAddress',
        addressRegion: 'Sevilla',
        addressCountry: 'ES',
      },
    },
  };
  // `organizer` y `validFrom` no se ponen: la agenda no los trae y no se inventan.
  const estado = estadoDe(e);
  if (estado) ev.eventStatus = estado;
  if (e.fin) ev.endDate = e.fin;
  if (e.descripcion) ev.description = e.descripcion;
  if (e.imagen || e.imagenCard) ev.image = imagenDe(e);
  if (e.url) ev.sameAs = e.url;
  if (e.categoria) ev.keywords = e.categoria;
  const precio = precioDe(e);
  if (precio) {
    if (precio.max === 0) ev.isAccessibleForFree = true;
    ev.offers = precio.min === precio.max
      ? { '@type': 'Offer', price: precio.min, priceCurrency: 'EUR', url: e.url || canonical }
      : {
        '@type': 'AggregateOffer', lowPrice: precio.min, highPrice: precio.max,
        priceCurrency: 'EUR', url: e.url || canonical,
      };
  }
  ev.description = ev.description || (e.nombre + ' en ' + (e.lugar || 'Sevilla') + ', ' + fecha + '.');
  return ev;
}

/// Los eventos que tienen su propia página, mucho más completa que la ficha:
/// se enlaza arriba, para la gente y para que Google sepa cuál es la buena.
const PAGINAS_PROPIAS = [
  [/^cabalgata-de-reyes-2027-01-05$/, '/cabalgata/', 'Mapa y hora de paso por tu calle'],
  [/^heraldo-real-2027-01-04$/, '/cabalgata/#heraldo', 'Recorrido del Heraldo y la Cabalgata'],
  [/^nochevieja-en-la-plaza-nueva-2026-12-31$/, '/nochevieja/', 'Uvas, Metro y autobuses en Nochevieja'],
  [/^loteria-de-navidad-2026-12-22$/, '/loteria/', 'Ver los premios'],
  [/^loteria-del-nino-2027-01-06$/, '/loteria-nino/', 'Ver los premios'],
];

function masCompleta(slug) {
  const p = PAGINAS_PROPIAS.find(([patron]) => patron.test(slug));
  return p ? `<p><a class="evento-mas" href="${p[1]}">${escapar(p[2])}</a></p>\n    ` : '';
}

export function paginaDe(e, molde) {
  const canonical = 'https://sevitime.com/evento/' + e.slug + '/';
  const fecha = fechaLarga(e);
  const titulo = e.nombre + ' — Eventos en Sevilla — SeviTime';
  const descripcion = descripcionCorta(e);
  const sobre = masCompleta(e.slug) + (e.descripcion && e.descripcion.trim()
    ? `<section class="evento-sobre">\n      <h2>Sobre el evento</h2>\n      ${parrafos(e.descripcion)}\n    </section>`
    : '');
  const valores = {
    clave: escapar(e.clave),
    slug: escapar(e.slug),
    nombre: escapar(e.nombre),
    titulo: escapar(titulo),
    descripcion: escapar(descripcion),
    canonical: escapar(canonical),
    imagen: escapar(imagenDe(e)),
    fecha: escapar(fecha),
    lugar: escapar(e.lugar || 'Sevilla'),
    categoria: escapar(e.categoria || 'Eventos'),
    cartel: cartelDe(e),
    sobre,
    json_ld: jsonSeguro(datosEstructurados(e, canonical, fecha)),
    evento_json: jsonSeguro(e),
  };
  return molde.replace(/\{\{([a-z_]+)\}\}/g, (todo, clave) => {
    if (!(clave in valores)) throw new Error('El molde tiene un token desconocido: {{' + clave + '}}');
    return valores[clave];
  });
}

export function xml(paginas) {
  const urls = paginas.map((e) =>
    `  <url>\n    <loc>https://sevitime.com/evento/${e.slug}/</loc>\n  </url>\n`).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls + '</urlset>\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const iDatos = process.argv.indexOf('--datos');
  let datos;
  if (iDatos !== -1) {
    datos = JSON.parse(readFileSync(process.argv[iDatos + 1], 'utf8'));
  } else {
    const r = await fetch(SNAPSHOT_URL);
    if (!r.ok) throw new Error('No se pudo bajar la foto de eventos: HTTP ' + r.status);
    datos = await r.json();
  }
  if (!datos || !Array.isArray(datos.events)) throw new Error('La foto de eventos no trae «events».');

  const molde = readFileSync(MOLDE, 'utf8');
  const paginas = elegir(datos.events);
  const slugs = new Set(paginas.map((e) => e.slug));
  const indice = {};

  for (const e of paginas) {
    indice[e.clave] = e.slug;
    const dir = join(CARPETA, e.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), paginaDe(e, molde));
  }

  // Fuera las páginas de eventos que ya no están en la foto.
  for (const d of readdirSync(CARPETA, { withFileTypes: true })) {
    if (d.isDirectory() && !slugs.has(d.name)) rmSync(join(CARPETA, d.name), { recursive: true, force: true });
  }

  const ordenado = Object.fromEntries(Object.entries(indice).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(CARPETA, 'indice.json'), JSON.stringify(ordenado, null, 2) + '\n');
  writeFileSync(join(RAIZ, 'sitemap-eventos.xml'), xml(paginas));
  console.log(`${paginas.length} eventos: evento/<slug>/, evento/indice.json y sitemap-eventos.xml.`);
  console.log('Falta: node tool/versionar.mjs');
}
