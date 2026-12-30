// Desde dónde se puede sellar, con los mismos casos que
// `test/services/sellar_test.dart` en la app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['pasaporte/sellos.js', 'pasaporte/reglas.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const { metrosQueFaltan } = ctx.window.sevitimeReglasSello;
const sellos = ctx.window.sevitimeSellos;
const sello = (id) => sellos.find((s) => s.id === id);
const norte = (p, m) => ({ lat: p.lat + m / 111195, lon: p.lon });

// Metros del centro al muro o a la calle, medidos en OpenStreetMap.
for (const [id, m] of Object.entries({ catedral: 105, pizjuan: 112, bellas_artes: 75, archivo_indias: 45, villamarin: 174 })) {
  test(id + ', desde la calle', () => assert.equal(metrosQueFaltan(sello(id), norte(sello(id), m)), 0));
}

test('el Alcázar, desde la Puerta del León', () => {
  assert.equal(metrosQueFaltan(sello('alcazar'), { lat: 37.38450, lon: -5.99216 }), 0);
});

test('desde la otra punta de Sevilla, no', () => {
  for (const s of sellos.filter((x) => x.lat != null)) assert.ok(metrosQueFaltan(s, { lat: 37.41, lon: -5.94 }) > 1000, s.id);
});

test('los de «la primera vez» siguen a 30 m del sitio', () => {
  const bar = { lat: 37.39, lon: -5.98 };
  assert.equal(metrosQueFaltan(sello('primer_bar'), norte(bar, 25), bar), 0);
  assert.ok(Math.abs(metrosQueFaltan(sello('primer_bar'), norte(bar, 60), bar) - 30) < 1);
});
