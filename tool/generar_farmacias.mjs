// Una página de farmacias de guardia por pueblo (16-dic-2026):
//
//   farmacias-de-guardia/<pueblo>/index.html   la página del pueblo
//   sitemap-farmacias.xml                      la lista de esas direcciones
//   farmacias-de-guardia/index.html            entre <!-- pueblos --> y
//                                              <!-- /pueblos -->, un enlace a
//                                              cada una
//
// POR QUÉ. Lo que la gente busca es «farmacia de guardia Dos Hermanas»,
// con el pueblo. Una sola página para toda la provincia no responde a eso
// para Google, por mucho que dentro tenga un desplegable.
//
// POR QUÉ NO TODOS LOS PUEBLOS. Google castiga muchas páginas iguales que
// solo cambian el nombre del pueblo («doorway pages»). Cada página tiene que
// traer algo suyo, y aquí lo suyo son sus farmacias: la lista de las que
// hacen guardia, con calle y teléfono, ya escrita en el HTML. Con una o dos
// farmacias eso no es una página, es una línea; esos pueblos siguen en la
// página de la provincia. Entran los que tienen al menos [MINIMO].
// La capital tampoco: es la propia página de la provincia, y una segunda
// competiría con ella.
//
// Las páginas son el molde `farmacias-de-guardia/index.html` con el pueblo
// puesto; `farmacias.js` ve `data-pueblo` y enseña solo ese pueblo.
//
// La lista sale de la vista `farmacias_guardia_todas` (las semanas que haya
// en ella): son las farmacias que han hecho guardia hace poco, que cambian
// poco. No hay cron detrás. Regenerar de vez en cuando, y siempre que se
// toque el molde:
//
//   node tool/generar_farmacias.mjs && node tool/versionar.mjs
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(RAIZ, 'farmacias-de-guardia');
const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

/// Farmacias distintas que tiene que tener un pueblo para su página.
export const MINIMO = 3;

/// Cuántos pueblos cercanos se enlazan al pie de cada página.
const VECINOS = 6;

/// «Dos Hermanas» → `dos-hermanas`.
export function slugDe(texto) {
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function texto(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/// Los pueblos con página, cada uno con sus farmacias sin repetir (por
/// calle), en orden alfabético. [filas] son las de la vista; [calle] corta
/// la dirección como la web (`SeviGuardias.calle`).
export function elegir(filas, calle) {
  const porPueblo = new Map();
  for (const f of filas) {
    const m = f.municipio || 'Sevilla';
    if (m === 'Sevilla' || !f.direccion) continue;
    if (!porPueblo.has(m)) porPueblo.set(m, new Map());
    const farmacias = porPueblo.get(m);
    const clave = calle(f.direccion).toLowerCase();
    const previa = farmacias.get(clave);
    // De la misma farmacia, la fila que más sabe (teléfono y sitio).
    if (!previa || (!previa.telefono && f.telefono) || (previa.lat == null && f.lat != null)) {
      farmacias.set(clave, {
        calle: calle(f.direccion), direccion: f.direccion.trim(),
        telefono: f.telefono || previa?.telefono || null,
        lat: f.lat ?? previa?.lat ?? null, lon: f.lon ?? previa?.lon ?? null,
      });
    }
  }
  const orden = new Intl.Collator('es');
  return [...porPueblo]
    .filter(([, farmacias]) => farmacias.size >= MINIMO)
    .map(([nombre, farmacias]) => {
      const lista = [...farmacias.values()].sort((a, b) => orden.compare(a.calle, b.calle));
      const conSitio = lista.filter((x) => x.lat != null);
      const centro = conSitio.length
        ? {
            lat: conSitio.reduce((s, x) => s + x.lat, 0) / conSitio.length,
            lon: conSitio.reduce((s, x) => s + x.lon, 0) / conSitio.length,
          }
        : null;
      return { nombre, slug: slugDe(nombre), farmacias: lista, centro };
    })
    .sort((a, b) => orden.compare(a.nombre, b.nombre));
}

/// Los [n] pueblos con página más cerca de [p], por el centro de sus
/// farmacias.
export function vecinos(p, pueblos, n = VECINOS) {
  if (!p.centro) return [];
  const d = (q) => (q.centro.lat - p.centro.lat) ** 2 +
    ((q.centro.lon - p.centro.lon) * Math.cos(p.centro.lat * Math.PI / 180)) ** 2;
  return pueblos.filter((q) => q !== p && q.centro).sort((a, b) => d(a) - d(b)).slice(0, n);
}

function telefonoLegible(t) {
  return t && t.length === 9 ? t.slice(0, 3) + ' ' + t.slice(3, 6) + ' ' + t.slice(6) : t;
}

/// Lo que va entre las marcas en la página de un pueblo: sus farmacias y
/// los pueblos de al lado.
export function bloquePueblo(p, pueblos) {
  const items = p.farmacias.map((f) => {
    const tel = f.telefono
      ? ` · <a href="tel:${texto(f.telefono)}">${texto(telefonoLegible(f.telefono))}</a>`
      : '';
    return `      <li>${texto(f.calle)}${tel}</li>`;
  });
  const cerca = vecinos(p, pueblos).map((q) =>
    `<a href="/farmacias-de-guardia/${q.slug}/">${texto(q.nombre)}</a>`);
  return [
    '  <section class="fg-todas" aria-labelledby="fg-todas-titulo">',
    `    <h2 id="fg-todas-titulo">Las ${p.farmacias.length} farmacias que hacen guardia en ${texto(p.nombre)}</h2>`,
    '    <p>Se turnan según el calendario del Colegio. Arriba sale la que está de guardia ahora.</p>',
    '    <ul>',
    ...items,
    '    </ul>',
    '  </section>',
    '  <nav class="fg-otros" aria-label="Farmacias de guardia de otros pueblos">',
    `    <p>Cerca de ${texto(p.nombre)}: ${cerca.join(', ')}. O <a href="/farmacias-de-guardia/">toda la provincia</a>.</p>`,
    '  </nav>',
  ].join('\n');
}

/// Lo que va entre las marcas en la página de la provincia: un enlace a
/// cada pueblo con página.
export function bloqueProvincia(pueblos) {
  return [
    '  <nav class="fg-otros" aria-labelledby="fg-pueblos-titulo">',
    '    <h2 id="fg-pueblos-titulo">Por pueblo</h2>',
    '    <ul class="fg-pueblos">',
    ...pueblos.map((p) =>
      `      <li><a href="/farmacias-de-guardia/${p.slug}/">${texto(p.nombre)}</a></li>`),
    '    </ul>',
    '  </nav>',
  ].join('\n');
}

const MARCA = /<!-- pueblos -->[\s\S]*?<!-- \/pueblos -->/;

export function conBloque(html, bloque) {
  if (!MARCA.test(html)) throw new Error('El molde ya no tiene <!-- pueblos -->: revisa el molde.');
  return html.replace(MARCA, () => '<!-- pueblos -->\n' + bloque + '\n  <!-- /pueblos -->');
}

function cambiar(html, de, a) {
  if (!html.includes(de)) {
    throw new Error(`El molde farmacias-de-guardia/index.html ya no tiene «${de.slice(0, 60)}».`);
  }
  return html.replace(de, () => a);
}

/// La página de un pueblo: el molde con el pueblo puesto.
export function paginaDe(p, pueblos, molde) {
  const url = 'https://sevitime.com/farmacias-de-guardia/' + p.slug + '/';
  const n = texto(p.nombre);
  let h = molde;
  h = cambiar(h, '<html lang="es">',
    '<html lang="es">\n<!-- GENERADO por tool/generar_farmacias.mjs desde farmacias-de-guardia/index.html. No lo edites a mano: se pisa. -->');
  h = h.replace(/<title>[^<]*<\/title>/, `<title>Farmacia de guardia en ${n} hoy, abierta ahora — SeviTime</title>`);
  h = h.replace(/<meta name="description" content="[^"]*">/,
    `<meta name="description" content="Qué farmacia de guardia hay abierta ahora mismo en ${n}, de día, de noche y en domingo, con su teléfono y cómo llegar. Y las ${p.farmacias.length} farmacias de ${n} que se turnan las guardias, según el calendario del Colegio de Farmacéuticos de Sevilla.">`);
  h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  h = h.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  h = h.replace(/<meta property="og:title" content="[^"]*">/,
    `<meta property="og:title" content="Farmacia de guardia en ${n}, abierta ahora">`);
  h = h.replace(/<meta property="og:description" content="[^"]*">/,
    `<meta property="og:description" content="La de guardia ahora mismo en ${n}, con teléfono y cómo llegar.">`);
  h = cambiar(h, '<h1>Farmacias de guardia en Sevilla</h1>', `<h1>Farmacia de guardia en ${n}</h1>`);
  h = cambiar(h, '<main class="farmacias" id="contenido" tabindex="-1">',
    `<main class="farmacias" id="contenido" tabindex="-1" data-pueblo="${n}">`);
  h = h.replace(/<p class="intro">[^<]*<\/p>/,
    `<p class="intro">La farmacia de guardia de ${n} que está abierta en este momento, con su teléfono y cómo llegar.</p>`);
  return conBloque(h, bloquePueblo(p, pueblos));
}

export function xml(pueblos) {
  const urls = pueblos.map((p) =>
    `  <url>\n    <loc>https://sevitime.com/farmacias-de-guardia/${p.slug}/</loc>\n    <changefreq>daily</changefreq>\n  </url>\n`).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '</urlset>\n';
}

async function pedirTodas() {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await fetch(SUPABASE_URL + '/rest/v1/farmacias_guardia_todas' +
      '?select=municipio,direccion,telefono,lat,lon&order=fuente,semana,orden' +
      '&limit=1000&offset=' + desde,
    { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } });
    if (!r.ok) throw new Error('Supabase ' + r.status);
    const lote = await r.json();
    filas.push(...lote);
    if (lote.length < 1000) return filas;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await import('../farmacias-de-guardia/guardias.js');
  const G = globalThis.SeviGuardias;
  const filas = await pedirTodas();
  const pueblos = elegir(filas, G.calle);
  if (pueblos.length < 20) {
    throw new Error(`Solo ${pueblos.length} pueblos: ¿la vista está vacía? No se toca nada.`);
  }

  const rutaMolde = join(CARPETA, 'index.html');
  const molde = conBloque(readFileSync(rutaMolde, 'utf8'), bloqueProvincia(pueblos));
  writeFileSync(rutaMolde, molde);

  // Fuera las de pueblos que ya no entran.
  const quedan = new Set(pueblos.map((p) => p.slug));
  for (const nombre of readdirSync(CARPETA)) {
    const ruta = join(CARPETA, nombre);
    if (statSync(ruta).isDirectory() && !quedan.has(nombre)) rmSync(ruta, { recursive: true });
  }
  for (const p of pueblos) {
    mkdirSync(join(CARPETA, p.slug), { recursive: true });
    writeFileSync(join(CARPETA, p.slug, 'index.html'), paginaDe(p, pueblos, molde));
  }
  writeFileSync(join(RAIZ, 'sitemap-farmacias.xml'), xml(pueblos));
  console.log(`${pueblos.length} pueblos con página, ${pueblos.reduce((s, p) => s + p.farmacias.length, 0)} farmacias.`);
}
