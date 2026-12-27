import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pagina } from './generar_cabalgatas_pueblos.mjs';

const lee = (r) => readFileSync(new URL(`../${r}`, import.meta.url), 'utf8');
const sinVersion = (s) => s.replace(/\?v=[0-9a-f]+/g, '');
const datos = JSON.parse(lee('cabalgata/pueblos/datos.json'));
const html = lee('cabalgata/pueblos/index.html');

test('la página publicada sale de los datos y del molde de hoy', () => {
  assert.equal(sinVersion(html), sinVersion(pagina(lee('cabalgata/index.html'), datos)));
});

test('cada pueblo lleva día, hora válida o vacía y enlace a su programa', () => {
  assert.equal(new Set(datos.cabalgatas.map((c) => c.pueblo)).size, datos.cabalgatas.length);
  for (const c of datos.cabalgatas) {
    assert.ok([5, 6].includes(c.dia), c.pueblo);
    assert.match(c.hora, /^$|^(1\d|2[0-3]):[0-5]\d$/, c.pueblo);
    assert.match(c.fuente, /^https:\/\//, c.pueblo);
    assert.ok(html.includes(`<strong>${c.pueblo}</strong>`), c.pueblo);
  }
});

test('no baja el mapa ni dice que es la de la capital', () => {
  assert.ok(!/maplibre|recorrido\.js|cabalgata\.js|ld\+json/.test(html));
});

test('el aviso de «ya ha pasado» no está escrito en el HTML', () => {
  assert.ok(!/ya ha pasado/.test(lee('cabalgata/index.html') + html));
});
