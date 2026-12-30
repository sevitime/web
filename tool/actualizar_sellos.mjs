#!/usr/bin/env node
// Genera `pasaporte/sellos.js` leyendo los sellos del repo de la app
// (`lib/services/passport_service.dart`) y los iconos de `tool/sellos_svg.json`.
//
// POR QUÉ ASÍ. El catálogo de sellos —qué monumentos hay, cómo se llaman, de
// qué color y qué pista se da— es una lista que ya existe y que se puede
// equivocar en un solo sitio: la app. Copiarla a mano a la web es pedir que
// dentro de seis meses digan cosas distintas, como ya pasó con las categorías
// de lugares (ver `actualizar_categorias.mjs`, mismo patrón).
//
// Uso, cuando se añada o se cambie un sello en la app:
//
//   node tool/actualizar_sellos.mjs
//
// Por defecto busca el otro repo como hermano de este (~/Documentos/sevitime
// y ~/Documentos/sevitime-web). Si está en otro sitio:
//
//   RUTA_APP=/ruta/al/repo/de/la/app node tool/actualizar_sellos.mjs
//
// LOS ICONOS NO SALEN DE AQUÍ. `tool/sellos_svg.json` lleva el trazado SVG de
// cada icono, sacado **una vez** de `MaterialIcons-Regular.otf` del SDK de
// Flutter (el mismo fichero que usa la app, licencia Apache 2.0) con
// fontTools: se buscó el codepoint de cada `Icons.*_rounded` en
// `icons.dart`, se extrajo el contorno del glifo y se escaló a la caja de
// 24×24 dando la vuelta al eje Y. Así la web enseña **el mismo dibujo** que
// el móvil y no un emoji parecido. Si se añade un sello con un icono nuevo,
// hay que añadir su trazado a ese JSON por el mismo camino; mientras no
// esté, el sello sale con el icono de monumento, como en la app.
//
// Si un sello del Dart no tiene icono en el JSON, este script avisa y sigue:
// que falte un dibujo no debe dejar la página sin el resto del pasaporte.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');
const repoApp = process.env.RUTA_APP || path.resolve(raiz, '..', 'sevitime');
const dart = path.join(repoApp, 'lib', 'services', 'passport_service.dart');

const fuente = readFileSync(dart, 'utf8');
const svg = JSON.parse(readFileSync(path.join(aqui, 'sellos_svg.json'), 'utf8'));

const ini = fuente.indexOf('static const List<PassportStamp> stamps = [');
if (ini < 0) {
  console.error('No encuentro la lista de sellos en ' + dart);
  process.exit(1);
}
const bloque = fuente.slice(ini, fuente.indexOf('\n  ];', ini));

const texto = (t, campo) => {
  const m = t.match(new RegExp(campo + ":\\s*'((?:[^'\\\\]|\\\\.)*)'"));
  return m ? m[1].replace(/\\'/g, "'") : null;
};
const numero = (t, campo) => {
  const m = t.match(new RegExp(campo + ':\\s*(-?[0-9.]+)'));
  return m ? Number(m[1]) : null;
};

// Los tipos que cuentan como «visitable», que es lo que decide si un sitio
// puede llevar el sello de un monumento (`PlaceTypes.esVisitable`): los de
// las cinco familias turísticas. Salen de la misma tabla que ya genera
// `lugares.js`, así que no hay una tercera copia de los tipos.
const FAMILIAS_TURISTICAS = ['historia', 'cultura', 'atracciones', 'iglesias', 'parques'];
const categorias = readFileSync(
  path.join(repoApp, 'lib', 'models', 'place_categories_data.dart'), 'utf8');
const visitables = [];
for (const m of categorias.matchAll(/'([a-z_]+)':\s*InfoTipoLugar\(\s*categoria:\s*'([a-z_]+)'/g)) {
  if (FAMILIAS_TURISTICAS.includes(m[2])) visitables.push(m[1]);
}
if (!visitables.length) {
  console.error('No he sacado ni un tipo visitable de place_categories_data.dart');
  process.exit(1);
}

// Las listas de tipos de los sellos genéricos («la primera vez que…»). En el
// Dart unas van escritas a mano y otras son `PlaceTypes.tiposCultura` o
// `tiposHistoria`, así que hay que resolverlas.
const tipos = readFileSync(
  path.join(repoApp, 'lib', 'models', 'tipos_lugar.dart'), 'utf8');
function listaDart(nombre) {
  // Las listas viven en `tipos_lugar.dart`, con «Lugar» detrás.
  const m = tipos.match(new RegExp('tipos' + nombre + "(?:Lugar)?\\s*=\\s*(?:<String>)?\\[([^\\]]*)\\]"));
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
}
function resolverTipos(txt) {
  const m = txt.match(/matchTypes:\s*(\[[^\]]*\]|PlaceTypes\.tipos\w+)/);
  if (!m) return null;
  const ref = m[1].match(/PlaceTypes\.tipos(\w+)/);
  if (ref) {
    const lista = listaDart(ref[1]);
    if (!lista.length) {
      console.error('No he podido resolver PlaceTypes.tipos' + ref[1]);
      process.exit(1);
    }
    return lista;
  }
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

// Por dónde se entra a los sitios que tienen la puerta lejos del centro.
const entradas = {};
for (const m of readFileSync(path.join(repoApp, 'lib', 'data', 'entradas_de_sitios.dart'), 'utf8')
  .matchAll(/'(-?[\d.]+_-?[\d.]+)':\s*\(lat:\s*(-?[\d.]+),\s*lon:\s*(-?[\d.]+)\)/g)) {
  entradas[m[1]] = { lat: Number(m[2]), lon: Number(m[3]) };
}

const sellos = [];
const faltan = [];
for (const trozo of bloque.split('PassportStamp(').slice(1)) {
  const id = texto(trozo, 'id');
  if (!id) continue;
  const color = trozo.match(/colorHex:\s*0x[fF]{2}([0-9a-fA-F]{6})/);
  const nombreIcono = svg.iconos[id];
  const d = nombreIcono ? svg.paths[nombreIcono] : null;
  if (!d) faltan.push(id);
  const lat = numero(trozo, '\\blat');
  const lon = numero(trozo, '\\blon');
  const radio = numero(trozo, 'radioM');
  sellos.push({
    id,
    label: texto(trozo, 'label'),
    color: color ? '#' + color[1].toUpperCase() : '#00897B',
    hint: texto(trozo, 'hint'),
    // `tipos` = los de «la primera vez que…», que se consiguen en cualquier
    // sitio de ese tipo; los demás son un monumento concreto, con su radio.
    tipos: resolverTipos(trozo),
    lat,
    lon,
    // `radio`: qué fichas son de este sello. `sellar`: a cuántos metros vale.
    radio,
    sellar: numero(trozo, 'sellarM') ?? radio,
    puerta: lat == null ? null : entradas[lat.toFixed(5) + '_' + lon.toFixed(5)] || null,
    // De un pueblo: va en el grupo de la provincia.
    provincia: /provincia:\s*true/.test(trozo),
    d: d || null,
  });
}

const cabecera = `// Catálogo de sellos del Pasaporte. **Generado**, no se edita a mano:
//
//   node tool/actualizar_sellos.mjs
//
// Sale de lib/services/passport_service.dart del repo de la app, y los
// trazados de los iconos de tool/sellos_svg.json (Material Icons, los mismos
// que dibuja el móvil). Si cambias un sello, cámbialo allí y vuelve a
// generar esto.
`;

writeFileSync(
  path.join(raiz, 'pasaporte', 'sellos.js'),
  cabecera +
    'window.sevitimeSellos = ' + JSON.stringify(sellos, null, 1) + ';\n' +
    'window.sevitimeTiposVisitables = ' + JSON.stringify(visitables) + ';\n',
  'utf8',
);

console.log('pasaporte/sellos.js: ' + sellos.length + ' sellos, ' +
  visitables.length + ' tipos visitables');
if (faltan.length) {
  console.warn('Sin trazado de icono (saldrán con el de monumento): ' + faltan.join(', '));
}
