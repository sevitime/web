// Lo que se propone al crear una ruta, con los mismos casos que
// `test/utils/propuesta_ruta_test.dart` en la app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['rutas/km.js', 'rutas/crear/propuestas.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const P = ctx.window.sevitimePropuestas;
const p = (nombre, lat = 37.386, nota = '') => ({ nombre, lat, lon: -5.99, tipo: 'bar', nota });
const cat = (t) => (t === 'bar' || t === 'cafe' ? 'hosteleria' : 'historia');

test('solo con los sitios, la ruta ya se puede enviar', () => {
  const r = [p('Casa Morales'), p('El Rinconcillo', 37.39)];
  assert.equal(P.nombre(r), 'De Casa Morales a El Rinconcillo');
  assert.equal(P.descripcion(r), '2 paradas: Casa Morales y El Rinconcillo.');
  assert.equal(P.icono(r, cat), 'tapas');
  assert.equal(P.icono([], cat), 'monumento');
});

test('no pasa de lo que admite el servidor', () => {
  const r = Array.from({ length: 12 }, (_, i) => p(('Un nombre larguísimo ' + i + ' ').repeat(4)));
  assert.ok(Array.from(P.nombre(r)).length <= 60);
  assert.ok(Array.from(P.descripcion(r)).length <= 200);
});

test('la duración va de 15 en 15, entre 15 y 360', () => {
  for (const n of [1, 2, 6, 12]) {
    const m = P.minutos(Array.from({ length: n }, (_, i) => p('x', 37.3 + i / 20)));
    assert.equal(m % 15, 0);
    assert.ok(m >= 15 && m <= 360);
  }
});

test('en una recomendación, la descripción es el porqué', () => {
  assert.equal(P.descripcion([p('Casa Morales', 37.386, 'Pedid la carrillada')]), 'Pedid la carrillada');
});
