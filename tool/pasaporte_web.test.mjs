// El Pasaporte en la web (20-dic-2026): mapa de sellos y «ya lo tienes» en
// las rutas. Aquí se comprueba lo que no necesita navegador: que el mapa se
// carga con las librerías propias, que solo pinta sellos con coordenadas y
// que la ficha de un sitio sigue ofreciendo sellar.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const leer = (f) => readFileSync(f, 'utf8');

test('el Pasaporte tiene mapa de sellos y carga MapLibre sin pedirlo a nadie', () => {
  const html = leer('pasaporte/index.html');
  const js = leer('pasaporte/pasaporte.js');
  assert.match(html, /id="mapa-sellos"/);
  assert.match(html, /id="mapa-cargando"/);
  assert.match(html, /Mapa de sellos/);
  assert.match(js, /'\/libs\/maplibre-gl\.js'/);
  assert.match(js, /'\/libs\/pmtiles\.js'/);
  assert.match(js, /'\/mapa\/estilo-mapa\.js'/);
  assert.match(js, /sevitimeEstiloMapa/);
  assert.match(js, /vigilarTeselas/);
  assert.match(js, /pas-marcador/);
  assert.match(js, /s\.lat != null && s\.lon != null/);
  // Los sellos genéricos (sin coordenadas) no salen en el mapa.
  const ctx = { window: {} };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('pasaporte/sellos.js'), ctx);
  const sellos = ctx.window.sevitimeSellos;
  assert.ok(sellos.some((s) => s.lat != null && s.lon != null));
  assert.ok(sellos.some((s) => s.lat == null));
});

test('las rutas marcan los sellos que ya tienes, como la app', () => {
  const js = leer('rutas/rutas.js');
  const html = leer('rutas/index.html');
  assert.match(js, /from\('passport_stamps'\)/);
  assert.match(js, /textoResumenSellos\(sellos, misSellos\)/);
  assert.match(js, /Sello del Pasaporte: ya lo tienes/);
  assert.match(html, /\.parada-sello\.hecho/);
});

test('sellar sigue en la ficha con las reglas de la app', () => {
  const sel = leer('lugar/sellar.js');
  assert.match(sel, /R\.metrosQueFaltan\(sello/);
  assert.match(leer('pasaporte/reglas.js'), /METROS_GENERICO = 30;[\s\S]*KMH_MAXIMOS = 20;/);
  assert.match(sel, /from\('passport_stamps'\)/);
  assert.match(leer('lugar/index.html'), /src="\/pasaporte\/sellos\.js\?v=[0-9a-f]{8}"[\s\S]*pasaporte\/reglas\.js\?v=[0-9a-f]{8}"[\s\S]*lugar\/sellar\.js/);
});

test('«¿Cómo funciona?» cuenta los sellos que hay', () => {
  const w = {};
  new Function('window', leer('pasaporte/sellos.js'))(w);
  const sitios = w.sevitimeSellos.filter((s) => s.lat != null);
  const provincia = sitios.filter((s) => s.provincia);
  const veces = w.sevitimeSellos.length - sitios.length;
  assert.ok(leer('pasaporte/index.html').includes(
    `Son ${sitios.length} sitios, ${provincia.length} de ellos por la provincia, y ${veces} primeras veces`));
});
