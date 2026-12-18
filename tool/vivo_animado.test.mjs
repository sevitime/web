// Los trenes de «En vivo» siguen la vía, no dan marcha atrás y no se escapan
// del último aviso de Renfe (mapa/vivo-animado.js).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import '../mapa/vivo-animado.js';

const { medir, enMetro, proyectar, anotar, avanzar } = globalThis.SeviVivoAnimado.puro;
const datos = JSON.parse(readFileSync(new URL('../mapa/vias.json', import.meta.url)));
const vias = Object.fromEntries(Object.entries(datos.lineas).map(([k, p]) => [k, medir(p)]));
const tren = (id, linea, lat, lon, parado = false) => ({ id, linea, lat, lon, parado });

test('posiciones reales del 18-dic-2026 caen sobre su vía', () => {
  for (const [linea, lat, lon] of [['C1', 37.58964, -5.72611], ['C1', 36.91168, -6.09515],
    ['C3', 37.8372, -5.76237], ['C5', 37.40723, -6.14827]]) {
    assert.ok(proyectar(vias[linea], [lon, lat]).d < 20, linea);
  }
});

test('ir a un metro de la línea y volver da lo mismo', () => {
  const p = enMetro(vias.C1, 70000);
  assert.ok(Math.abs(proyectar(vias.C1, p).s - 70000) < 2);
});

test('un tren avanza hacia donde va de verdad, sin pasarse ni retroceder', () => {
  // 23566 (par, C1) iba hacia Utrera: estas son dos posiciones seguidas.
  let e = anotar(null, tren('3051V23566C1', 'C1', 37.24915, -5.86937), vias, 0);
  const salida = e.s;
  const real = proyectar(vias.C1, [-5.86197, 37.24377]).s;
  assert.equal(e.sentido, Math.sign(real - salida));
  let previa = e.s;
  for (let t = 0; t < 200; t += 0.1) {
    avanzar(e, 0.1, t, vias.C1.largo);
    assert.ok((e.s - previa) * e.sentido >= 0);
    previa = e.s;
  }
  assert.ok(Math.abs(e.s - salida) <= 35 * 14 + 1);
  e = anotar(e, tren('3051V23566C1', 'C1', 37.24377, -5.86197), vias, 200);
  assert.equal(e.s, previa);
});

test('parado en una estación, se queda en ella', () => {
  const e = anotar(null, tren('3051V23569C1', 'C1', 37.58964, -5.72611, true), vias, 0);
  const s = e.s;
  for (let t = 0; t < 60; t++) avanzar(e, 1, t, vias.C1.largo);
  assert.equal(e.s, s);
});

test('lejos de toda vía conocida, se queda en su punto', () => {
  const e = anotar(null, tren('3051V1C9', 'C9', 37.0, -5.0), vias, 0);
  assert.equal(e.via, null);
  assert.deepEqual(e.punto, [-5.0, 37.0]);
});
