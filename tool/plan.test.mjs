// Las fechas y el recuento de /plan/ tienen que decir lo mismo que la app
// (test/models/plan_test.dart).
import assert from 'node:assert/strict';
import { test } from 'node:test';

await import('../plan/plan.js');
const { fecha, resumen } = globalThis.SeviPlan;

test('la fecha se dice igual que en la app', () => {
  const ahora = new Date(2026, 11, 18, 23, 30);
  assert.equal(fecha(new Date(2026, 11, 18, 23, 45), ahora), 'Hoy, 23:45');
  assert.equal(fecha(new Date(2026, 11, 19, 0, 15), ahora), 'Mañana, 00:15');
  assert.equal(fecha(new Date(2026, 11, 20, 21), ahora), 'Domingo 20 de diciembre, 21:00');
});

test('solo cuentan quienes van', () => {
  const g = (...v) => v.map((viene) => ({ viene }));
  assert.equal(resumen(g('no', 'quiza')), 'Todavía no va nadie');
  assert.equal(resumen(g('si', 'no')), 'Va 1 persona');
  assert.equal(resumen(g('si', 'si')), 'Van 2 personas');
});
