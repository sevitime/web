// Buscar un sitio por lo que es: «heladerías cerca» encuentra Rayas aunque
// no diga «heladería» en el nombre. Los mismos casos que
// `test/utils/que_es_test.dart` en la app, con la misma tabla (`queEs` en el
// bloque CATEGORIAS_LUGARES, generado desde la app).
//
//   node --test tool/que_es.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const ctx = { console, window: {}, localStorage: { getItem: () => null, setItem() {} } };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync('lugares.js', 'utf8'), ctx);
const { queEsDe, casaConBusqueda, entraEnExplorar, aLugar } = ctx.window.sevitimeLugares;

const sitio = (nombre, tipo, cocinas = []) =>
  ({ nombre, tipo, cocinas, direccion: '', lat: 37.39, lon: -5.99 });

test('una pregunta por un tipo se entiende como ese tipo', () => {
  for (const [q, palabra] of [
    ['heladerías', 'heladeria'], ['Helado cerca', 'heladeria'],
    ['una farmacia abierta', 'farmacia'], ['museos de sevilla', 'museo'],
    ['Monumentos', 'monumento'],
    ['dónde comer', 'restaurante'], ['bares', 'bar'],
  ]) {
    assert.equal(queEsDe(q)?.palabras[0], palabra, q);
  }
});

test('un nombre, dos tipos o solo relleno no son una pregunta por un tipo', () => {
  for (const q of ['Museo de Bellas Artes', 'bar metropolis', 'Heladería Rayas',
    'catedral', 'bar restaurante', 'de la']) {
    assert.equal(queEsDe(q), null, q);
  }
});

test('«heladerías cerca» encuentra la que no lo dice en el nombre', () => {
  assert.equal(casaConBusqueda(sitio('Rayas', 'ice_cream'), 'heladerías cerca'), true);
  assert.equal(casaConBusqueda(sitio('Bar Helado', 'bar'), 'heladerías cerca'), false);
});

test('«monumentos» encuentra los que no lo dicen, y no los monumentos a alguien', () => {
  assert.equal(casaConBusqueda(sitio('Torre del Oro', 'tower'), 'monumentos'), true);
  assert.equal(casaConBusqueda(sitio('Bar Monumental', 'bar'), 'monumentos'), false);
  assert.equal(queEsDe('Monumento a Colón'), null);
});

test('la cocina también cuenta', () => {
  assert.equal(casaConBusqueda(sitio('Da Vinci', 'restaurant', ['pizza']), 'pizza'), true);
  assert.equal(casaConBusqueda(sitio('Kiyomi', 'restaurant', ['japanese']), 'sushi'), true);
});

test('el nombre y la calle se siguen buscando como antes', () => {
  assert.equal(casaConBusqueda(sitio('Museo de Bellas Artes', 'museum'), 'bellas'), true);
  assert.equal(casaConBusqueda({ ...sitio('Bar X', 'bar'), direccion: 'Calle Feria, 3' }, 'feria'), true);
  assert.equal(casaConBusqueda(sitio('Bar X', 'bar'), 'catedral'), false);
});

test('aLugar guarda la cocina de OSM', () => {
  const p = aLugar({ type: 'node', id: 1, lat: 37.39, lon: -5.99,
    tags: { amenity: 'restaurant', name: 'Da Vinci', cuisine: 'pizza;italian' } });
  assert.deepEqual([...p.cocinas], ['pizza', 'italian']);
});

test('aseos, cajeros, aparcamientos y churrerías (30-dic-2026)', () => {
  assert.equal(casaConBusqueda(sitio('Aseos públicos', 'toilets'), 'baño'), true);
  assert.equal(casaConBusqueda(sitio('Caixabank', 'atm'), 'cajero automático'), true);
  assert.equal(casaConBusqueda(sitio('Cano y Cueto', 'parking'), 'dónde aparcar'), true);
  assert.equal(casaConBusqueda(sitio('Churrería La Esperanza', 'fast_food'), 'churros'), true);
  assert.equal(casaConBusqueda(sitio('Parque de la Churrería', 'park'), 'churros'), false);
  assert.equal(queEsDe('Fuente de Híspalis'), null);
});

test('en «Todos», los servicios no se ojean pero sí se buscan', () => {
  const aseo = sitio('Aseos públicos', 'toilets');
  assert.equal(entraEnExplorar(aseo, null, ''), false);
  assert.equal(entraEnExplorar(aseo, null, 'aseos'), true);
  // Con un chip puesto, manda el chip.
  assert.equal(entraEnExplorar(aseo, ['bar'], 'aseos'), false);
});

test('un grifo sin nombre no sale buscando «fuente», y sí pidiendo agua', () => {
  const grifo = sitio('Fuente de agua potable', 'drinking_water');
  assert.equal(casaConBusqueda(grifo, 'fuente'), false);
  assert.equal(casaConBusqueda(grifo, 'fuente de agua'), true);
  assert.equal(casaConBusqueda(sitio('Fuente de Híspalis', 'artwork'), 'fuente'), true);
});
