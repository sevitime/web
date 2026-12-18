// Pruebas de explorar/atardecer.js. Los casos son los MISMOS que
// test/utils/atardecer_test.dart en la app, y si está el repo de la app al
// lado, se comprueba que los miradores son los de
// lib/data/miradores_atardecer.dart.
//
//   node --test tool/atardecer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

await import('../explorar/atardecer.js');
const A = globalThis.SeviAtardecer;

const cielo = (bajas, medias, altas, lluvia = 0) => ({ bajas, medias, altas, lluvia });
// 17-dic-2026 a las 18:07 en Madrid (UTC+1).
const madrid = (h, m) => Date.UTC(2026, 11, 17, h - 1, m);
const puesta = madrid(18, 7);

test('la calidad, como en la app', () => {
  assert.equal(A.calificar(cielo(10, 20, 50)), 'bonito');
  assert.equal(A.calificar(cielo(5, 5, 10)), 'despejado');
  assert.equal(A.calificar(cielo(80, 20, 50)), 'nublado');
  assert.equal(A.calificar(cielo(10, 20, 50, 1)), 'nublado');
  assert.equal(A.calificar(cielo(42, 91, 78)), 'regular');
  assert.equal(A.calificar(cielo(10, 95, 95)), 'regular');
});

test('de tres horas antes a veinte minutos después', () => {
  assert.equal(A.aLaVista(puesta, madrid(15, 6)), false);
  assert.equal(A.aLaVista(puesta, madrid(15, 7)), true);
  assert.equal(A.aLaVista(puesta, madrid(18, 27)), true);
  assert.equal(A.aLaVista(puesta, madrid(18, 28)), false);
});

test('cuánto falta', () => {
  assert.equal(A.cuantoFalta(puesta, madrid(16, 47)), 'en 1 h 20 min');
  assert.equal(A.cuantoFalta(puesta, madrid(17, 7)), 'en 1 h');
  assert.equal(A.cuantoFalta(puesta, madrid(17, 42)), 'en 25 min');
  assert.equal(A.cuantoFalta(puesta, madrid(18, 8)), 'ahora');
  assert.equal(A.cuantoFalta(puesta, madrid(18, 17)), 'hace 10 min');
});

test('lee Open-Meteo con las nubes de la hora más cercana y la hora de Madrid', () => {
  const d = A.desdeJson({
    utc_offset_seconds: 3600,
    daily: { sunset: ['2026-12-17T18:07'] },
    hourly: {
      time: ['2026-12-17T17:00', '2026-12-17T18:00', '2026-12-17T19:00'],
      cloud_cover_low: [0, 42, 90],
      cloud_cover_mid: [0, 91, 90],
      cloud_cover_high: [0, 78, 90],
      precipitation: [0, 0, 2],
    },
  });
  assert.equal(d.puesta, puesta);
  assert.equal(d.hora, '18:07');
  assert.deepEqual([d.bajas, d.medias, d.altas], [42, 91, 78]);
  assert.equal(A.desdeJson({}), null);
});

test('desde la Campana, los tres más cerca son de la capital', () => {
  const cerca = A.miradoresCerca(37.3934, -5.9945);
  assert.equal(cerca.length, 3);
  assert.ok(cerca.every((e) => e.mirador.municipio === 'Sevilla'));
  assert.ok(cerca[0].metros < cerca[2].metros);
  assert.equal(A.miradoresCerca(40.4, -3.7).length, 0);
});

const DART = new URL('../../sevitime/lib/data/miradores_atardecer.dart', import.meta.url);
test('los miradores son los de la app', { skip: !existsSync(DART) && 'sin el repo de la app' }, () => {
  const texto = readFileSync(DART, 'utf8');
  const re = /nombre: '([^']+)',\s*municipio: '([^']+)',\s*lat: ([\d.-]+),\s*lon: ([\d.-]+)/g;
  const app = [...texto.matchAll(re)].map((m) => [m[1], m[2], +m[3], +m[4]]);
  const web = A.MIRADORES.map((m) => [m.nombre, m.municipio, m.lat, m.lon]);
  assert.ok(app.length > 10);
  assert.deepEqual(web, app);
});
