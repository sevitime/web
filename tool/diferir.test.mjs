// Rendimiento de /explorar/: los scripts que no son lo primero que se ve se
// cargan después del plan del día, y la foto de sitios no repite claveDe por
// cada par vecino. Ver AGENTS.md (Rendimiento, 20-dic-2026).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync('explorar/index.html', 'utf8');
const diferir = readFileSync('diferir.js', 'utf8');
const diario = readFileSync('diario.js', 'utf8');
const explorar = readFileSync('explorar/explorar.js', 'utf8');
const lugares = readFileSync('lugares.js', 'utf8');

test('los scripts de abajo llevan data-diferir y diferir.js los carga en orden', () => {
  for (const ruta of ['/sugerir.js', '/fotos/aceptacion.js', '/transporte/paradas.js',
    '/explorar/tu-parada.js', '/cronologia/comun.js', '/cronologia/tira.js',
    '/visitas.js']) {
    assert.match(html, new RegExp(`<script type="text/plain" data-diferir src="${ruta.replace(/\./g, '\\.')}`), ruta);
  }
  assert.match(html, /<script defer src="\/diferir\.js/);
  assert.match(diferir, /querySelectorAll\('script\[data-diferir\]'\)/);
  assert.match(diferir, /s\.async = false;/);
  assert.match(diferir, /addEventListener\('sevi:plan', unaVez/);
  assert.match(diferir, /setTimeout\(unaVez, 1200\)/);
});

test('el atardecer va con los críticos para no empujar la cronología al llegar', () => {
  assert.match(html, /<script defer src="\/explorar\/atardecer\.js/);
});

test('el plan se pinta en cuanto llega y avisa a quien espera la lista', () => {
  assert.match(diario, /document\.dispatchEvent\(new CustomEvent\('sevi:plan'\)\)/);
  assert.match(diario, /plan\.then\(function \(frase\)[\s\S]*?huecoPlan\.appendChild\(parrafoPlan\(frase, true\)\)[\s\S]*?avisarPlan\(\);/);
  assert.match(explorar, /document\.addEventListener\('sevi:plan', pedirLista, \{ once: true \}\)/);
  assert.match(explorar, /setTimeout\(pedirLista, 1200\)/);
});

test('los scripts críticos van antes que diferir.js y explorar.js después de lugares y auth', () => {
  const orden = ['/diario.js', '/nav.js', '/lugares.js', '/auth.js',
    '/pasaporte/sellos.js', '/explorar/ficha-destacado.js', '/explorar/tiempo.js',
    '/explorar/atardecer.js', '/explorar/explorar.js', '/diferir.js'];
  let pos = -1;
  for (const ruta of orden) {
    const i = html.indexOf(`<script defer src="${ruta}`);
    assert.ok(i > pos, ruta + ' en orden');
    pos = i;
  }
});

test('juntarDeOsm precalcula claveDe una vez y no lo llama en cada par vecino', () => {
  assert.match(lugares, /const claves = lugares\.map\(\(p\) => claveDe\(p\.lat, p\.lon\)\);/);
  assert.match(lugares, /if \(claves\[i\] === claves\[j\]\) continue;/);
  assert.doesNotMatch(lugares, /if \(claveDe\(a\.lat, a\.lon\) === claveDe\(b\.lat, b\.lon\)\) continue;/);
  assert.match(lugares, /ladoDeFusion\(fila, lugares\[i\], claves\[i\]\)/);
});
