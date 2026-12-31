// El plan del día según el tiempo y la hora, con los mismos cortes que la app
// (`test/utils/plan_del_dia_test.dart` del repo sevitime).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const js = readFileSync('diario.js', 'utf8');
const trozo = js.slice(js.indexOf('  function condicionDelTiempo('),
  js.indexOf('  /// La frase que toca hoy de las de esa condición.'));
const { condicionDelTiempo, franjaDelPlan, opcionesDePlan } = new Function(
  `${trozo}\nreturn { condicionDelTiempo, franjaDelPlan, opcionesDePlan };`)();

const con = (t, code = 0, mm = 0) => condicionDelTiempo(
  { temperature_2m: t, apparent_temperature: t, weather_code: code, precipitation: mm });

test('cada temperatura, lo suyo', () => {
  assert.deepEqual([8, 12, 13, 17.9, 18, 27, 28, 34, 35].map((t) => con(t)),
    ['frio', 'frio', 'fresco', 'fresco', 'buen_tiempo', 'buen_tiempo',
      'calorcito', 'calorcito', 'calor']);
  assert.equal(con(20, 3), 'nublado');
  assert.equal(con(30, 3), 'calorcito');
  assert.equal(con(20, 61, 2), 'lluvia');
  assert.equal(con(20, 61, 15), 'lluvia_fuerte');
});

test('mañana, tarde y noche', () => {
  assert.deepEqual([0, 6, 7, 13, 14, 19, 20, 23].map(franjaDelPlan),
    ['noche', 'noche', 'manana', 'manana', 'tarde', 'tarde', 'noche', 'noche']);
});

test('de noche no salen los de día, y sin frases nuevas sigue habiendo plan', () => {
  const viejas = { frio: ['f'], noche: ['n'], lluvia: ['l'], default: ['d'] };
  assert.deepEqual(opcionesDePlan(viejas, 'frio', 'noche'), ['n']);
  assert.deepEqual(opcionesDePlan(viejas, 'lluvia', 'noche'), ['l']);
  assert.deepEqual(opcionesDePlan(viejas, 'fresco', 'manana'), ['d']);
  const nuevas = { ...viejas, frio_manana: ['a', 'b'], calor_noche: ['c'] };
  assert.deepEqual(opcionesDePlan(nuevas, 'frio', 'manana'), ['a', 'f', 'b']);
  assert.deepEqual(opcionesDePlan(nuevas, 'calorcito', 'noche'), ['c', 'n']);
});
