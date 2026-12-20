// Pruebas de gasolineras/logica.js: los MISMOS casos que
// test/data/gasolineras_test.dart en la app.
//
//   node --test tool/gasolineras.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

await import('../gasolineras/logica.js');
const G = globalThis.SeviGasolineras;

// Miércoles = 3.
const ab = (h, hh, mm = 0, dia = 3) => G.abiertaEn(h, dia, hh * 60 + mm);

test('24 horas', () => {
  assert.equal(ab('L-D: 24H', 3), true);
  assert.equal(G.abiertaSiempre('L-D: 24H'), true);
  assert.equal(G.abiertaSiempre('L-D: 00:00-23:59'), true);
  assert.equal(G.abiertaSiempre('L-D: 06:00-22:00'), false);
});

test('de una hora a otra, y la medianoche', () => {
  assert.equal(ab('L-D: 06:00-22:00', 21, 59), true);
  assert.equal(ab('L-D: 06:00-22:00', 22), false);
  assert.equal(ab('L-D: 06:00-00:00', 23, 30), true);
  assert.equal(ab('L-D: 22:00-06:00', 2), true);
  assert.equal(ab('L-D: 22:00-06:00', 12), false);
});

test('cada día lo suyo', () => {
  const h = 'L-V: 07:00-21:00; S: 08:00-14:00';
  assert.equal(ab(h, 20), true);
  assert.equal(ab(h, 16, 0, 6), false);
  assert.equal(ab(h, 10, 0, 7), false);
  assert.equal(ab('L-S: 07:00-13:00 y 16:00-21:00', 14), false);
  assert.equal(ab('L-S: 07:00-13:00 y 16:00-21:00', 17), true);
});

test('lo que no se entiende, ni abierta ni cerrada', () => {
  assert.equal(ab('', 10), null);
  assert.equal(ab('L: 06:00-22:00', 10), null);
  assert.equal(ab('Consultar', 10), null);
});

const g = (id, o) => ({ id, lat: 37.39, lon: -5.99, municipio: 'Sevilla', ...o });
const todas = [
  g('cara', { g95: 1.6, diesel: 1.7 }),
  g('barata', { g95: 1.3, diesel: 1.5, lat: 37.395 }),
  g('sin95', { diesel: 1.4 }),
  g('lejos', { g95: 1.2, lat: 37.47 }),
  g('pueblo', { g95: 1.25, municipio: 'Dos Hermanas', lat: 37.28 }),
];
const yo = { lat: 37.39, lon: -5.99 };

test('orden, radio y pueblo, como en la app', () => {
  let r = G.ordenadas(todas, 'g95', { origen: yo, radioKm: 5, minimo: 2 });
  assert.deepEqual(r.lista.map((x) => x.g.id), ['barata', 'cara']);
  assert.equal(r.radioKm, 5);
  r = G.ordenadas(todas, 'g95', { origen: yo });
  assert.equal(r.radioKm, 10);
  assert.equal(r.lista[0].g.id, 'lejos');
  r = G.ordenadas(todas, 'g95', { municipio: 'Dos Hermanas' });
  assert.deepEqual(r.lista.map((x) => x.g.id), ['pueblo']);
  assert.equal(r.lista[0].metros, null);
});

test('la ubicación de un PC solo vale si cae en la provincia', () => {
  assert.equal(G.enLaProvincia(37.3891, -5.9845), true);  // Sevilla
  assert.equal(G.enLaProvincia(36.92, -6.07), true);      // Lebrija
  assert.equal(G.enLaProvincia(37.29, -4.88), true);      // Estepa
  assert.equal(G.enLaProvincia(38.08, -5.82), true);      // Guadalcanal
  assert.equal(G.enLaProvincia(40.4168, -3.7038), false); // Madrid
  assert.equal(G.enLaProvincia(37.26, -6.95), false);     // Huelva
  assert.equal(G.enLaProvincia(36.72, -4.42), false);     // Málaga
});

test('textos', () => {
  assert.equal(G.precioTexto(1.259), '1,259 €');
  assert.equal(G.distanciaTexto(320), 'a 300 m');
  assert.equal(G.distanciaTexto(2400), 'a 2,4 km');
  assert.equal(G.distanciaTexto(31200), 'a 31 km');
  assert.equal(G.rotuloLegible('MOEVE'), 'Moeve');
  assert.equal(G.rotuloLegible('E.S. MAGDAOIL'), 'E.S. Magdaoil');
  assert.equal(G.rotuloLegible('BP'), 'BP');
  assert.equal(G.rotuloLegible('HIJOS DE OLIVA'), 'Hijos de Oliva');
});

test('la hora de Sevilla', () => {
  // 21:30 UTC del miércoles 16 de diciembre = 22:30 en Sevilla.
  assert.deepEqual(G.ahoraEnSevilla(new Date('2026-12-16T21:30:00Z')), { dia: 3, minuto: 22 * 60 + 30 });
});

test('la página está en el sitemap, el menú y la portada', () => {
  const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(leer('sitemap.xml'), /sevitime\.com\/gasolineras\//);
  assert.match(leer('nav.js'), /\/gasolineras\//);
  assert.match(leer('index.html'), /class="atajo" href="\/gasolineras\/"/);
});
