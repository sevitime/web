// El paseo de una ruta, con los mismos casos que
// `test/utils/paseo_ruta_test.dart` en la app.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const ctx = { window: {}, URLSearchParams };
vm.createContext(ctx);
for (const f of ['pasaporte/sellos.js', 'pasaporte/reglas.js', 'rutas/paseo-logica.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const sello = (id) => ctx.window.sevitimeSellos.find((s) => s.id === id);
const L = ctx.window.sevitimePaseoLogica;

const alcazar = { nombre: 'Real Alcázar', lat: 37.38325, lon: -5.99025, place_key: '37.38325_-5.99025' };
const torre = { nombre: 'Torre del Oro', lat: 37.3824, lon: -5.99632, place_key: 'x' };
const yo = (lat, lon, error = 10, kmh = 0) => ({ lat, lon, error, kmh });

test('al Alcázar se llega por la Puerta del León, y dentro también se ha llegado', () => {
  assert.equal(L.haLlegado(alcazar, yo(37.38452, -5.99218)), true);
  assert.equal(L.haLlegado(alcazar, yo(37.38325, -5.99025)), true);
  assert.match(decodeURIComponent(L.urlLlegar(alcazar)), /destination=37\.3845,-5\.99216&travelmode=walking/);
});

test('con el GPS perdido no se llega, y en coche no se sella', () => {
  assert.equal(L.haLlegado(torre, yo(37.3824, -5.99632, 200)), false);
  assert.equal(L.haLlegado(torre, yo(37.3850, -5.99632)), false);
  assert.equal(L.puedeSellar(torre, yo(37.3824, -5.99632), sello('torre_del_oro')), true);
  assert.equal(L.puedeSellar(torre, yo(37.3824, -5.99632, 10, 30), sello('torre_del_oro')), false);
  assert.equal(L.puedeSellar(torre, null, sello('torre_del_oro')), false);
});

test('Google Maps: las intermedias en orden y nunca más de nueve', () => {
  const q = (paradas) => new URL(L.urlRecorrido(paradas)).searchParams;
  const tres = q([torre, alcazar, { lat: 37.39, lon: -5.99 }]);
  assert.equal(tres.get('origin'), '37.3824,-5.99632');
  assert.equal(tres.get('waypoints'), '37.3845,-5.99216');
  assert.equal(tres.get('destination'), '37.39,-5.99');
  const doce = q(Array.from({ length: 12 }, (_, i) => ({ lat: 37 + i / 4, lon: -5.99 })));
  assert.equal(doce.get('waypoints').split('|').length, 9);
  assert.equal(doce.get('destination'), '39.75,-5.99');
});

test('se retoma donde se iba, salvo otra ruta, de ayer o roto', () => {
  const ruta = { id: 1, paradas: [torre, alcazar] };
  const ahora = Date.now(), h = 3600000;
  assert.equal(L.retomarPaseo(L.guardarPaseo(1, 1, ahora - 2 * h), ruta, ahora), 1);
  for (const g of [null, 'roto', L.guardarPaseo(2, 1, ahora), L.guardarPaseo(1, 1, ahora - 20 * h), L.guardarPaseo(1, 5, ahora)]) {
    assert.equal(L.retomarPaseo(g, ruta, ahora), 0);
  }
});

const DART = '../sevitime/lib/data/entradas_de_sitios.dart';
test('las entradas son las mismas que en la app', { skip: !existsSync(DART) }, () => {
  const filas = [...readFileSync(DART, 'utf8').matchAll(/'([^']+)': \(lat: ([\d.-]+), lon: ([\d.-]+)\)/g)];
  assert.ok(filas.length >= 2);
  const enWeb = readFileSync('rutas/paseo-logica.js', 'utf8').match(/^ {4}'[\d._-]+':/gm).length;
  assert.equal(enWeb, filas.length);
  for (const [, clave, lat, lon] of filas) {
    const p = L.puerta({ place_key: clave });
    assert.deepEqual([p.lat, p.lon], [Number(lat), Number(lon)]);
  }
});

test('a la Catedral se llega, y se sella, desde la calle', () => {
  const catedral = { nombre: 'Catedral', lat: 37.38592, lon: -5.99315, place_key: '37.38592_-5.99315' };
  const calle = yo(37.38592 + 90 / 111195, -5.99315);
  assert.equal(L.haLlegado(catedral, calle), true);
  assert.equal(L.puedeSellar(catedral, calle, sello('catedral')), true);
  assert.equal(L.haLlegado(catedral, yo(37.38592 + 200 / 111195, -5.99315)), false);
});
