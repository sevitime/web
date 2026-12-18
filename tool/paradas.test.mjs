// Pruebas de transporte/paradas.js: las mismas reglas que
// `foto_transporte.dart`, `texto_salida.dart` y `tu_parada_provider.dart`.
//
//   node --test tool/paradas.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = {
  getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
  setItem: (k, v) => guardado.set(k, v),
};
await import('../transporte/paradas.js');
const S = globalThis.SeviParadas;
beforeEach(() => guardado.clear());

const linea = (nombre) => ({ op: 'tussam', nombre, tipo: 'bus', color: null });
const parada = { id: 'tussam:1', op: 'tussam', nombre: 'Plaza Nueva', lat: 37.389, lon: -5.995,
  lineas: ['tussam:A7', 'tussam:C5', 'tussam:27', 'tussam:40'] };
const foto = {
  version: 1,
  lineas: { 'tussam:A7': linea('A7'), 'tussam:C5': linea('C5'), 'tussam:27': linea('27'), 'tussam:40': linea('40') },
  paradas: [parada],
  dias: {
    '2026-11-12': { 'tussam:1': [['tussam:27', 'Búho', [1450, 25]]] },
    '2026-11-13': { 'tussam:1': [
      ['tussam:A7', 'Feria', [421]],
      ['tussam:27', 'Sevilla Este', [430]],
      ['tussam:C5', 'Duque', [412, 12, 12, 120]],
    ] },
    '2026-11-14': { 'tussam:1': [['tussam:C5', 'Duque', [10]]] },
  },
};
const a = (h, m, fecha = '2026-11-13') => ({ fecha, min: h * 60 + m });

test('la hora es la de Sevilla, también con el cambio de hora', () => {
  assert.deepEqual(S.ahoraEnSevilla(new Date('2026-12-19T23:30:30Z')), { fecha: '2026-12-20', min: 30.5 });
  assert.deepEqual(S.ahoraEnSevilla(new Date('2026-07-01T10:00:00Z')), { fecha: '2026-07-01', min: 720 });
});

test('las salidas de la próxima hora y media, y las auxiliares al final', () => {
  const l = S.lineasDe(foto, parada, a(7, 0));
  assert.deepEqual(l.map((x) => x.nombre), ['C5', '27', '40', 'A7']);
  assert.deepEqual(l[0].salen, [424, 436]);
  assert.deepEqual(l[2].salen, []);
});

test('los búhos de ayer y lo de mañana, alrededor de la medianoche', () => {
  const madrugada = S.lineasDe(foto, parada, a(0, 5));
  assert.equal(madrugada[0].destino, 'Búho');
  assert.deepEqual(madrugada[0].salen, [10, 35]);
  const noche = S.lineasDe(foto, parada, a(23, 50));
  // 00:10 de mañana y el búho de hoy no existe en esta foto.
  assert.deepEqual(noche[0].salen, [1450]);
  assert.equal(S.textoSalida(1450, 1430), '20 min');
});

test('cómo se dice', () => {
  assert.equal(S.textoSalidas([424, 436], 420), '4 · 16 min');
  assert.equal(S.textoSalidas([420.5], 420), 'ahora');
  assert.equal(S.textoSalidas([424, 495], 420), '4 min · 08:15');
  assert.equal(S.textoSalida(1505, 1430), '01:05');
});

test('el Consorcio: agrupado, en orden y pasada la medianoche', () => {
  const l = S.lineasDelConsorcio([
    { servicio: '23:58', nombre: 'M-120 Directo', destino: 'Plaza de Armas' },
    { servicio: '00:10', nombre: 'M-111 Mairena', destino: 'Mairena' },
    { servicio: '23:40', nombre: 'M-111 Mairena', destino: 'Mairena' },
    { servicio: 'nada', nombre: 'X' },
  ], a(23, 50));
  assert.deepEqual(l.map((x) => [x.nombre, x.salen]), [['M-120', [1438]], ['M-111', [1450]]]);
});

test('marcar y quitar la estrella', () => {
  assert.equal(S.alternar(parada), true);
  assert.equal(S.esFavorita('tussam:1'), true);
  assert.deepEqual(Object.keys(S.favoritas()[0]), ['id', 'nombre', 'lat', 'lon', 'op']);
  assert.equal(S.alternar(parada), false);
  assert.equal(S.favoritas().length, 0);
  guardado.set('sevi-paradas-v1', '{roto');
  assert.deepEqual(S.favoritas(), []);
});

test('qué parada va en la portada', () => {
  const p = (nombre, m, salen) => ({ nombre, m, lineas: salen ? [{ salen }] : [] });
  const casa = p('Casa', 4000, [430]);
  const trabajo = p('Trabajo', 200, [440]);
  const sinNada = p('Noche', 50);
  const metros = (_, x) => x.m;
  assert.equal(S.paraLaPortada([casa, trabajo], {}, metros), trabajo);
  assert.equal(S.paraLaPortada([casa, trabajo], null, metros), casa);
  assert.equal(S.paraLaPortada([sinNada, casa], {}, metros), casa);
  assert.equal(S.paraLaPortada([sinNada], {}, metros), sinNada);
  assert.equal(S.paraLaPortada([{ ...casa, sinHorario: true }], {}, metros), null);
});
