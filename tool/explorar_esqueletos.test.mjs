// Los bloques de /explorar/ que llegan por red llevan su silueta en el HTML
// con el mismo alto que el bloque real (20-dic-2026). Sin ellas, el tiempo,
// el plan, la cronología y las tarjetas del día aparecían de golpe y movían
// la página: CLS medido 0,50-0,57 en móvil. Con las siluetas: 0.
//
//   node --test tool/explorar_esqueletos.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync('explorar/index.html', 'utf8');
const css = readFileSync('estilo.css', 'utf8');
const tiempo = readFileSync('explorar/tiempo.js', 'utf8');
const diario = readFileSync('diario.js', 'utf8');
const tira = readFileSync('cronologia/tira.js', 'utf8');

test('cada hueco de Explorar que llega por red trae su esqueleto en el HTML', () => {
  assert.match(html, /id="hueco-tiempo">\s*<div class="hueso tiempo-hueso"/);
  assert.match(html, /id="hueco-plan">\s*<div class="hueso plan-hueso"/);
  assert.match(html, /id="hueco-crono">\s*<div class="tira-crono tira-crono-hueso"/);
  assert.match(html, /id="hueco-diario">\s*<div class="diario diario-hueso"[\s\S]{0,200}hueso diario-tarjeta-hueso[\s\S]{0,120}hueso diario-tarjeta-hueso/);
});

test('los esqueletos miden lo que mide su bloque real', () => {
  assert.match(css, /\.tiempo-hueso \{ --hueso-alto: 56px; margin-top: 18px; \}/);
  assert.match(css, /\.plan-hueso \{ --hueso-alto: 46px; margin: 12px 0 20px; \}/);
  assert.match(css, /\.diario-tarjeta-hueso \{ --hueso-alto: 316px; \}/);
  assert.match(css, /\.tira-crono-hueso-fila \{[\s\S]*?min-height: 57px;/);
  assert.match(css, /\.tira-crono-hueso-honor \{ min-height: 31px; \}/);
});

test('cada script quita su esqueleto al pintar y también si falla la red', () => {
  // tiempo.js: vacía el hueco en los dos fallos y antes de pintar.
  assert.match(tiempo, /catch \(_\) \{ donde\.textContent = ''; return; \}/);
  assert.match(tiempo, /if \(!t \|\| !t\.current\) \{ donde\.textContent = ''; return; \}/);
  assert.match(tiempo, /donde\.textContent = '';\s*donde\.appendChild\(caja\);/);
  // diario.js: pinta el plan en cuanto llega (el esqueleto se va con él) y
  // las tarjetas en cuanto llegan; si algo falla los dos huecos quedan vacíos.
  assert.match(diario, /plan\.then\(function \(frase\) \{[\s\S]*?huecoPlan\.textContent = '';/);
  assert.match(diario, /hueco\.textContent = '';/);
  assert.match(diario, /if \(!planPintado && huecoPlan\) huecoPlan\.textContent = '';/);
  // tira.js: quita el de la cronología al pintar y si no llega nada.
  assert.match(tira, /function quitarEsqueleto\(\)/);
  assert.match(tira, /quitarEsqueleto\(\);\s*if \(sec\) sec\.replaceWith\(nueva\); else hueco\.appendChild\(nueva\);/);
  assert.match(tira, /if \(!sec\) quitarEsqueleto\(\);/);
});

// La tarjeta del atardecer solo sale unas horas: su silueta la pone un script
// en línea que calcula la puesta de sol sin red (27-dic-2026).
function puestaCalculada(ahora) {
  const codigo = /<div id="hueco-atardecer"><\/div>[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const hueco = { innerHTML: '' };
  const ventana = {};
  const Fecha = { now: () => ahora };
  new Function('window', 'document', 'Date', codigo)(ventana, { getElementById: () => hueco }, Fecha);
  return { puesta: ventana.__puestaCalculada, silueta: hueco.innerHTML.includes('atardecer-hueso') };
}

test('la puesta de sol calculada se queda a menos de 3 minutos de la real', () => {
  // Las de Open-Meteo para el centro de Sevilla.
  for (const real of ['2026-02-11T18:58:00+01:00', '2026-03-20T19:35:00+01:00', '2026-06-21T21:48:00+02:00',
    '2026-11-03T18:23:00+01:00', '2026-12-27T18:12:00+01:00']) {
    const ms = Date.parse(real);
    const { puesta } = puestaCalculada(ms);
    assert.ok(Math.abs(puesta - ms) < 3 * 60e3, `${real}: ${new Date(puesta).toISOString()}`);
  }
});

test('la silueta del atardecer solo sale cuando va a salir la tarjeta', () => {
  assert.equal(puestaCalculada(Date.parse('2026-12-27T17:00:00+01:00')).silueta, true);
  assert.equal(puestaCalculada(Date.parse('2026-12-27T12:00:00+01:00')).silueta, false);
  assert.equal(puestaCalculada(Date.parse('2026-12-27T19:00:00+01:00')).silueta, false);
  assert.match(html, /\.atardecer-hueso \{ --hueso-alto: 106px; margin-top: 10px; \}/);
});

test('atardecer.js quita la silueta en todas sus salidas', () => {
  const js = readFileSync('explorar/atardecer.js', 'utf8');
  const iniciar = js.slice(js.indexOf('async function iniciar(donde)'), js.indexOf('function arrancar()'));
  assert.equal((iniciar.match(/donde\.textContent = ''/g) || []).length, 7);
  assert.match(iniciar, /donde\.textContent = '';\s*donde\.appendChild\(boton\);/);
});
