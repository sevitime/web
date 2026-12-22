// Pruebas de cabalgata/recorrido.js. Son los MISMOS casos que
// test/data/cabalgata_test.dart en la app.
//
//   node --test tool/cabalgata.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { RUTA_APP } from './generar_cabalgata.mjs';

await import('../cabalgata/recorrido.js');
const C = globalThis.SeviCabalgata;

test('los datos son los de la app', { skip: !existsSync(RUTA_APP) && 'sin el repo de la app' }, () => {
  assert.deepEqual(C.DATOS, JSON.parse(readFileSync(RUTA_APP, 'utf8')));
});

test('la línea empieza en la salida', () => {
  const [lat, lon] = C.linea[0];
  assert.ok(C.metros(lat, lon, 37.3787, -5.9893) < 100);
});

test('la calle más cercana a quien mira', () => {
  const r = C.masCercano(37.3910, -5.9841);
  assert.equal(r.tramo.n, 'Recaredo');
  assert.equal(C.horaTexto(r.tramo.h), '16:45');
  assert.ok(r.distancia < 40);
  assert.equal(C.masCercano(37.3982, -5.9916).tramo.n, 'Feria');
  assert.equal(C.masCercano(37.3770, -5.9977).tramo.n, 'Asunción');
  assert.ok(C.masCercano(37.2830, -5.9209).distancia > 9000);
});

test('la posición de un PC, sacada de la conexión, no se da por buena', () => {
  assert.equal(C.ubicacionFiable(25, 40), true);
  assert.equal(C.ubicacionFiable(5000, 40), false);
  assert.equal(C.ubicacionFiable(undefined, 40), false);
  assert.equal(C.ubicacionFiable(50, 390000), false);
});

test('ya pasó a las 22:30 del día 5', () => {
  assert.equal(C.yaPaso(new Date('2027-01-05T22:20:00+01:00')), false);
  assert.equal(C.yaPaso(new Date('2027-01-05T22:31:00+01:00')), true);
});

test('textos', () => {
  assert.equal(C.fechaLarga(), 'Martes 5 de enero');
  assert.equal(C.textoDistancia(340), 'a 350 m');
  assert.equal(C.textoDistancia(1240), 'a 1,2 km');
  assert.equal(C.textoDistancia(40), 'al lado');
});

test('la página cuenta los cortes, el Heraldo y las preguntas, y su índice llega', () => {
  const html = readFileSync(new URL('../cabalgata/index.html', import.meta.url), 'utf8');
  for (const [, id] of html.matchAll(/href="#([a-z]+)"/g)) assert.ok(html.includes(`id="${id}"`), id);
  // Las horas que repiten las preguntas son las de la lista de calles.
  const hora = (calle) => C.horaTexto(C.DATOS.tramos.find((t) => t.n === calle).h);
  assert.equal(hora('Menéndez y Pelayo'), '16:10');
  assert.equal(hora('Recaredo'), '16:45');
  assert.equal(hora('Ronda de Capuchinos'), '17:15');
  assert.equal(hora('Resolana'), '17:55');
  assert.equal(hora('San Jacinto'), '19:20');
});
