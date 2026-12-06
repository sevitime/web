// Pruebas de tiendas-festivos/calendario.js. Los textos son los MISMOS casos
// que test/data/calendario_comercial_test.dart en la app, y si está el repo
// de la app al lado, se comprueba que los días coinciden con los suyos.
//
//   node --test tool/tiendas_festivos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

await import('../tiendas-festivos/calendario.js');
const C = globalThis.SeviComercio;
const { conBloque } = await import('./generar_tiendas.mjs');

// Hora de Sevilla en invierno = UTC+1; en abril, UTC+2.
const sevilla = (iso, desfase = '+01:00') => new Date(iso + desfase);

for (const anio of ['2026', '2027']) {
  test(`${anio} tiene los 16 días de apertura y 14 festivos`, () => {
    assert.equal(C.APERTURAS.filter((f) => f.startsWith(anio)).length, 16);
    assert.equal(Object.keys(C.FESTIVOS).filter((f) => f.startsWith(anio)).length, 14);
  });
}

test('la permuta de Sevilla: abre el 8 de diciembre y no el 26 de julio', () => {
  assert.equal(C.diaComercial('2026-12-08').apertura, true);
  assert.equal(C.diaComercial('2026-07-26'), null);
});

test('un domingo normal antes del puente: mañana abren, y el martes', () => {
  const a = C.avisoComercio(sevilla('2026-12-06T20:00'));
  assert.equal(a.titulo, 'Mañana abren las tiendas');
  assert.equal(a.texto, 'Festivo: Día de la Constitución. En Sevilla capital pueden abrir ' +
    'los centros comerciales y las tiendas grandes. El martes 8 (La Inmaculada), también.');
});

test('el lunes del puente: hoy abren, y mañana también', () => {
  const a = C.avisoComercio(sevilla('2026-12-07T09:00'));
  assert.equal(a.titulo, 'Hoy abren las tiendas');
  assert.ok(a.texto.endsWith('Mañana (La Inmaculada), también.'));
});

test('un sábado antes de un domingo de apertura', () => {
  const a = C.avisoComercio(sevilla('2026-12-12T12:00'));
  assert.equal(a.titulo, 'Mañana abren las tiendas');
  assert.ok(a.texto.startsWith('Domingo de apertura.'));
});

test('un festivo sin apertura: cierran las grandes', () => {
  const a = C.avisoComercio(sevilla('2026-12-24T12:00'));
  assert.equal(a.titulo, 'Mañana es festivo');
  assert.equal(a.texto, 'Festivo: Navidad. En Sevilla capital cierran los centros ' +
    'comerciales y las tiendas grandes; las pequeñas pueden abrir.');
});

test('Jueves Santo abre y Viernes Santo no: se dice', () => {
  const a = C.avisoComercio(sevilla('2026-04-02T12:00', '+02:00'));
  assert.equal(a.titulo, 'Hoy abren las tiendas');
  assert.ok(a.texto.endsWith('Mañana (Viernes Santo) es festivo y cierran.'));
});

test('un día cualquiera no tiene aviso; la página dice que es normal y cuándo la próxima', () => {
  assert.equal(C.avisoComercio(sevilla('2026-12-10T12:00')), null);
  assert.deepEqual(C.respuesta(sevilla('2026-12-10T12:00')), {
    titulo: 'Hoy las tiendas abren con normalidad',
    texto: 'Es un día laborable en Sevilla capital. El próximo domingo o festivo de apertura es el domingo 13 de diciembre.',
  });
});

test('un domingo sin apertura, la página lo dice', () => {
  const r = C.respuesta(sevilla('2027-02-07T12:00'));
  assert.equal(r.titulo, 'Hoy no es domingo de apertura');
  assert.ok(r.texto.endsWith('El próximo domingo o festivo de apertura es el lunes 1 de marzo.'));
});

test('de madrugada cuenta el día de Sevilla, no el de UTC', () => {
  // 0:30 del lunes 7 en Sevilla son las 23:30 del domingo en UTC.
  assert.equal(C.avisoComercio(sevilla('2026-12-07T00:30')).titulo, 'Hoy abren las tiendas');
});

test('fuera del calendario no se inventa nada', () => {
  assert.equal(C.diaComercial('2028-01-01'), null);
  assert.equal(C.respuesta(sevilla('2028-01-02T12:00')).titulo, 'Aún no tenemos el calendario de este año');
});

test('la lista escrita en la página está al día', () => {
  const html = readFileSync(new URL('../tiendas-festivos/index.html', import.meta.url), 'utf8');
  assert.equal(conBloque(html), html, 'node tool/generar_tiendas.mjs');
});

const APP = new URL('../../sevitime/lib/data/calendario_comercial.dart', import.meta.url);
test('los días son los mismos que en la app', { skip: !existsSync(APP) && 'sin el repo de la app al lado' }, () => {
  const dart = readFileSync(APP, 'utf8');
  const festivos = Object.fromEntries([...dart.matchAll(/'(\d{4}-\d{2}-\d{2})': '([^']+)'/g)].map((m) => [m[1], m[2]]));
  const bloqueAperturas = dart.slice(dart.indexOf('const _aperturas'), dart.indexOf('};', dart.indexOf('const _aperturas')));
  const aperturas = [...bloqueAperturas.matchAll(/'(\d{4}-\d{2}-\d{2})'/g)].map((m) => m[1]);
  assert.deepEqual(C.FESTIVOS, festivos);
  assert.deepEqual(C.APERTURAS, aperturas);
  assert.match(dart, /calendarioComercialHasta = DateTime\(2027, 12, 31\)/);
});
