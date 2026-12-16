import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { MINIMO, elegir, paginaDe, slugDe, vecinos, xml, conBloque } from './generar_farmacias.mjs';

await import('../farmacias-de-guardia/guardias.js');
const G = globalThis.SeviGuardias;

const fila = (municipio, direccion, extra = {}) =>
  ({ municipio, direccion, telefono: null, lat: 37.3, lon: -5.9, ...extra });

test('solo los pueblos con al menos MINIMO farmacias distintas, sin la capital', () => {
  const filas = [
    fila('Sevilla', 'Sierpes, 1'), fila('Sevilla', 'Feria, 2'), fila('Sevilla', 'Betis, 3'),
    fila('Gelves', 'Real, 1'), fila('Gelves', 'Real, 1'), fila('Gelves', 'Ancha, 2'),
    ...Array.from({ length: MINIMO }, (_, i) => fila('Utrera', `Calle ${i + 1}, ${i + 1}`)),
  ];
  const p = elegir(filas, G.calle);
  assert.deepEqual(p.map((x) => x.nombre), ['Utrera']);
  assert.equal(p[0].slug, 'utrera');
  assert.equal(p[0].farmacias.length, MINIMO);
});

test('de la misma farmacia se queda con la fila que trae el teléfono', () => {
  const filas = [
    fila('Utrera', 'A, 1'), fila('Utrera', 'A, 1 - Frente al mercado', { telefono: '955000000' }),
    fila('Utrera', 'B, 2'), fila('Utrera', 'C, 3'),
  ];
  const [u] = elegir(filas, G.calle);
  assert.equal(u.farmacias.find((f) => f.calle === 'A, 1').telefono, '955000000');
});

test('el nombre de la página', () => {
  assert.equal(slugDe('Alcalá de Guadaíra'), 'alcala-de-guadaira');
  assert.equal(slugDe('Peñaflor'), 'penaflor');
});

test('los vecinos son los más cercanos y nunca él mismo', () => {
  const a = { nombre: 'A', centro: { lat: 37, lon: -6 } };
  const b = { nombre: 'B', centro: { lat: 37.01, lon: -6 } };
  const c = { nombre: 'C', centro: { lat: 38, lon: -6 } };
  assert.deepEqual(vecinos(a, [a, b, c], 1).map((x) => x.nombre), ['B']);
});

test('la página de un pueblo sale del molde con su pueblo puesto', () => {
  const molde = readFileSync(new URL('../farmacias-de-guardia/index.html', import.meta.url), 'utf8');
  const pueblos = elegir([
    fila('Utrera', 'A, 1', { telefono: '955111222' }), fila('Utrera', 'B, 2'), fila('Utrera', 'C, 3'),
    fila('Lebrija', 'D, 1', { lat: 36.9 }), fila('Lebrija', 'E, 2', { lat: 36.9 }), fila('Lebrija', 'F, 3', { lat: 36.9 }),
  ], G.calle);
  const html = paginaDe(pueblos.find((p) => p.nombre === 'Utrera'), pueblos, molde);
  assert.match(html, /<title>Farmacia de guardia en Utrera hoy/);
  assert.match(html, /<link rel="canonical" href="https:\/\/sevitime.com\/farmacias-de-guardia\/utrera\/">/);
  assert.match(html, /data-pueblo="Utrera"/);
  assert.match(html, /<h1>Farmacia de guardia en Utrera<\/h1>/);
  assert.match(html, /Las 3 farmacias que hacen guardia en Utrera/);
  assert.match(html, /<a href="tel:955111222">955 111 222<\/a>/);
  assert.match(html, /href="\/farmacias-de-guardia\/lebrija\/">Lebrija</);
  assert.equal((html.match(/<!-- pueblos -->/g) || []).length, 1);
  assert.match(xml(pueblos), /<loc>https:\/\/sevitime.com\/farmacias-de-guardia\/utrera\/<\/loc>/);
});

test('sin las marcas no escribe nada a ciegas', () => {
  assert.throws(() => conBloque('<html></html>', 'x'));
});

test('la página de la provincia enlaza a cada pueblo, y cada uno tiene su página', () => {
  const provincia = readFileSync(new URL('../farmacias-de-guardia/index.html', import.meta.url), 'utf8');
  const enlaces = [...provincia.matchAll(/href="\/farmacias-de-guardia\/([a-z0-9-]+)\/"/g)].map((m) => m[1]);
  assert.ok(enlaces.length >= 20);
  const mapa = readFileSync(new URL('../sitemap-farmacias.xml', import.meta.url), 'utf8');
  for (const s of enlaces) {
    readFileSync(new URL(`../farmacias-de-guardia/${s}/index.html`, import.meta.url));
    assert.ok(mapa.includes(`/farmacias-de-guardia/${s}/`), `${s} falta en el sitemap`);
  }
  assert.match(readFileSync(new URL('../robots.txt', import.meta.url), 'utf8'), /sitemap-farmacias\.xml/);
});
