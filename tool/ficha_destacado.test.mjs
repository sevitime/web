// Pruebas de explorar/ficha-destacado.js, con los MISMOS casos que
// test/utils/ficha_del_destacado_test.dart en la app.
//
//   node --test tool/ficha_destacado.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../explorar/ficha-destacado.js');
const F = globalThis.SeviFichaDestacado;

const lat = 37.3890;
const lon = -5.9910;
const metros = (a, b) => Math.abs(a.lat - b.lat) * 111320;
const sitio = (nombre, { tipo = 'monument', norte = 0, otro } = {}) =>
  ({ nombre, lat: lat + norte / 111320, lon, tipo, otrosNombres: otro ? [otro] : [] });
const buscar = (nombre, cerca) => F.buscar({ nombre, lat, lon }, cerca, metros);

test('sin contar tildes, artículos ni «de Sevilla»', () => {
  const museo = sitio('Museo de Bellas Artes', { norte: 212 });
  assert.equal(buscar('Museo de Bellas Artes de Sevilla', [museo]), museo);
});

test('por su otro nombre', () => {
  const puente = sitio('Puente de Isabel II', { otro: 'Puente de Triana' });
  assert.equal(buscar('Puente de Triana', [puente]), puente);
});

test('de dos que se llaman igual, el más cercano', () => {
  const lejos = sitio('Iglesia de San Pedro', { norte: 300 });
  const cerca = sitio('Iglesia de San Pedro', { norte: 80 });
  assert.equal(buscar('Iglesia de San Pedro', [lejos, cerca]), cerca);
});

test('no se confunde con lo que está al lado ni con otro lejos', () => {
  assert.equal(buscar('Calle Feria', [sitio('Mercado de Abastos Calle Feria')]), null);
  assert.equal(buscar('Plaza de la Alfalfa', [sitio('Plaza de la Alfalfa', { tipo: 'drinking_water' })]), null);
  assert.equal(buscar('Isla Mágica', [sitio('Isla Mágica', { tipo: 'parking' })]), null);
  assert.equal(buscar('El Rinconcillo', [sitio('El Rinconcillo', { norte: 900 })]), null);
});
