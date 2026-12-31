// «¿Está abierto?» según el horario de OSM (`estaAbierto` en lugares.js),
// para la lista de Guardados de la web, como la app desde la +182.
//
// Es copia de `HorarioUtils.estaAbierto` en la app
// (`lib/utils/horario_utils.dart`): estos son los mismos casos que
// `test/utils/horario_utils_test.dart`. Si se cambia una, se cambia la otra.
//
//   node --test tool/horario_abierto.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

function cargar() {
  const ctx = {
    console, window: {},
    localStorage: { getItem: () => null, setItem() {} },
    navigator: {},
    matchMedia: () => ({ matches: false }),
  };
  ctx.window.matchMedia = ctx.matchMedia;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync('lugares.js', 'utf8'), ctx);
  return ctx.window.sevitimeLugares;
}

const { estaAbierto, textoCambio } = cargar();
// Lunes de referencia (1 ene 2024, como en el test de la app).
const lunes = (h, m = 0) => new Date(2024, 0, 1, h, m);
const martes = (h, m = 0) => new Date(2024, 0, 2, h, m);
const miercoles = (h, m = 0) => new Date(2024, 0, 3, h, m);
const jueves = (h, m = 0) => new Date(2024, 0, 4, h, m);
const viernes = (h, m = 0) => new Date(2024, 0, 5, h, m);
const sabado = (h, m = 0) => new Date(2024, 0, 6, h, m);
const domingo = (h, m = 0) => new Date(2024, 0, 7, h, m);

test('sin horario o con basura no dice nada', () => {
  assert.equal(estaAbierto(''), null);
  assert.equal(estaAbierto('   '), null);
  assert.equal(estaAbierto(null), null);
  assert.equal(estaAbierto(undefined), null);
});

test('24/7, open y off', () => {
  assert.equal(estaAbierto('24/7', lunes(3)), true);
  assert.equal(estaAbierto('open', lunes(3)), true);
  assert.equal(estaAbierto('off', lunes(12)), false);
});

test('día simple', () => {
  assert.equal(estaAbierto('Mo 09:00-18:00', lunes(12)), true);
  assert.equal(estaAbierto('Mo 09:00-18:00', lunes(20)), false);
  assert.equal(estaAbierto('Mo 09:00-18:00', martes(12)), null);
});

test('rango de días, también cruzado', () => {
  assert.equal(estaAbierto('Mo-Fr 09:00-18:00', miercoles(12)), true);
  assert.equal(estaAbierto('Mo-Fr 09:00-18:00', sabado(12)), null);
  assert.equal(estaAbierto('Fr-Mo 09:00-18:00', sabado(12)), true);
  assert.equal(estaAbierto('Fr-Mo 09:00-18:00', miercoles(12)), null);
});

test('horas cruzadas de medianoche', () => {
  assert.equal(estaAbierto('Mo 22:00-02:00', lunes(23)), true);
  assert.equal(estaAbierto('Mo 22:00-02:00', martes(1)), true);
  assert.equal(estaAbierto('Mo 22:00-02:00', lunes(10)), false);
});

test('días separados por coma', () => {
  assert.equal(estaAbierto('Mo,We,Fr 09:00-18:00', miercoles(12)), true);
  assert.equal(estaAbierto('Mo,We,Fr 09:00-18:00', martes(12)), null);
});

test('sin día: solo la hora', () => {
  assert.equal(estaAbierto('09:00-18:00', lunes(12)), true);
  assert.equal(estaAbierto('09:00-18:00', lunes(20)), false);
});

test('varias reglas separadas por punto y coma', () => {
  const h = 'Mo-Fr 09:00-18:00; Sa 10:00-14:00';
  assert.equal(estaAbierto(h, sabado(12)), true);
  assert.equal(estaAbierto(h, miercoles(12)), true);
  assert.equal(estaAbierto(h, domingo(12)), null);
  // El sábado la regla sí aplica y a las 9 aún está cerrado.
  assert.equal(estaAbierto(h, sabado(9)), false);
});

test('horario partido y de madrugada', () => {
  assert.equal(estaAbierto('Mo-Fr 07:00-16:00,20:30-00:00', miercoles(9)), true);
  assert.equal(estaAbierto('Mo-Fr 07:00-16:00,20:30-00:00', miercoles(18)), false);
  assert.equal(estaAbierto('Mo-Fr 07:00-16:00,20:30-00:00', miercoles(22)), true);
  assert.equal(estaAbierto('Mo-Fr 07:00-16:00,20:30-00:00', sabado(9)), null);
  assert.equal(
    estaAbierto('Mo-Fr 07:00-16:00; Mo-Fr 20:30-00:00', miercoles(22)),
    true,
  );
  assert.equal(
    estaAbierto('Mo-Fr 07:00-16:00,20:30-01:00', jueves(0, 30)),
    true,
  );
});

test('horarios reales de OSM', () => {
  const bar = 'Mo-Th 08:00-24:00; Fr-Sa 08:00-02:00; Su 09:00-17:00';
  assert.equal(estaAbierto(bar, viernes(21, 30)), true);
  assert.equal(estaAbierto(bar, viernes(4)), false);
});

test('cuándo abre o cierra, con las palabras de la app', () => {
  const partido = 'Mo-Su 12:00-16:30, 20:00-24:00';
  assert.equal(textoCambio(partido, lunes(17)), 'abre a las 20:00');
  assert.equal(textoCambio(partido, lunes(13)), 'cierra a las 16:30');
  assert.equal(textoCambio('Mo 01:00-15:00', lunes(0)), 'abre a la 1:00');
  assert.equal(textoCambio('Mo-Fr 09:00-18:00', lunes(20)), 'abre mañana a las 9:00');
  assert.equal(textoCambio('Mo-Fr 09:00-18:00', viernes(20)), 'abre el lunes a las 9:00');
  assert.equal(textoCambio('Mo-Su 20:00-02:00', lunes(22)), 'cierra a las 2:00');
  assert.equal(textoCambio('24/7', lunes(12)), null);
  assert.equal(textoCambio('Mo-Su 00:00-24:00', lunes(12)), null);
  assert.equal(textoCambio('', lunes(12)), null);
});
