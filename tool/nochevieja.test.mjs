// La página de Nochevieja (20-dic-2026): estática, de temporada, con su
// entrada en el menú y la portada, y datos que no se inventan.
//
//   node --test tool/nochevieja.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync('nochevieja/index.html', 'utf8');

test('existe, es indexable y tiene canonical y FAQ válida', () => {
  assert.match(html, /<title>Nochevieja en Sevilla 2026/);
  assert.match(html, /<link rel="canonical" href="https:\/\/sevitime\.com\/nochevieja\/">/);
  assert.doesNotMatch(html, /noindex/);
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'falta el JSON-LD');
  const datos = JSON.parse(m[1]);
  assert.equal(datos['@type'], 'FAQPage');
  assert.equal(datos.mainEntity.length, 4);
});

test('los datos clave están escritos en la página', () => {
  for (const t of ['21:30', '1:00', '2:00', '5:00', '8:00', '18:30', '22:00']) {
    assert.ok(html.includes(t), t);
  }
  assert.match(html, /no\s+hay\s+campanadas\s+oficiales/i);
  assert.match(html, /plaza Nueva/);
});

test('se llega desde el menú de temporada, la portada y el sitemap', () => {
  assert.match(readFileSync('nav.js', 'utf8'), /'\/nochevieja\/', 'Nochevieja', '2027-01-01T12:00:00\+01:00'/);
  assert.match(readFileSync('index.html', 'utf8'), /href="\/nochevieja\/" data-hasta="2027-01-01T12:00:00\+01:00"/);
  assert.match(readFileSync('sitemap.xml', 'utf8'), /sevitime\.com\/nochevieja\//);
});
