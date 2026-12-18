// Dónde llueve en «En vivo» (mapa/vivo-lluvia.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import '../mapa/vivo-lluvia.js';

const { rejilla, fuerza, interpolar } = globalThis.SeviVivoLluvia.puro;

test('nublado sin agua no es lluvia; una llovizna con código de lluvia, sí', () => {
  assert.equal(fuerza({ weather_code: 3, precipitation: 0.03, interval: 900 }), 0);
  assert.ok(fuerza({ weather_code: 61, precipitation: 0.03, interval: 900 }) > 0);
  assert.equal(fuerza({ weather_code: 65, precipitation: 2, interval: 900 }), 8);
  assert.equal(fuerza({ weather_code: 71, precipitation: 0, interval: 900 }), 0);
});

test('llueve en su zona y no en la otra punta de la provincia', () => {
  const puntos = rejilla();
  const valores = puntos.map((_, i) => (i === 7 ? 4 : 0));
  assert.ok(interpolar(valores, ...puntos[7]) > 3.9);
  assert.equal(interpolar(valores, ...puntos[28]), 0);
  // Fuera de la rejilla no revienta: vale el borde.
  assert.equal(interpolar(valores, -4, 39), 0);
});
