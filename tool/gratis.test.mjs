// Pruebas de gratis-hoy/. Los casos son los MISMOS que
// test/data/gratis_sevilla_test.dart en la app, y si está el repo de la app
// al lado, se comprueba que gratis.json es idéntico al JSON de
// lib/data/gratis_sevilla.dart.
//
//   node --test tool/gratis.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

await import('../tiendas-festivos/calendario.js');
await import('../gratis-hoy/gratis.js');
const G = globalThis.SeviGratis;
const { conBloque } = await import('./generar_gratis.mjs');

const TEXTO = readFileSync(new URL('../gratis-hoy/gratis.json', import.meta.url), 'utf8');
const DATOS = JSON.parse(TEXTO);
const ids = (f) => G.franjasDe(f, DATOS).map((x) => x.id);

test('horario de verano: del último domingo de marzo al de octubre', () => {
  assert.equal(G.esHorarioDeVerano('2027-03-27'), false);
  assert.equal(G.esHorarioDeVerano('2027-03-28'), true);
  assert.equal(G.esHorarioDeVerano('2027-10-30'), true);
  assert.equal(G.esHorarioDeVerano('2027-10-31'), false);
  assert.equal(G.esHorarioDeVerano('2026-12-16'), false);
});

test('las franjas de cada día, como en la app', () => {
  assert.deepEqual(ids('2026-12-20'), ['fabiola', 'catedral']);
  assert.deepEqual(ids('2026-12-21'), ['pilatos', 'bucarelli', 'duenas']);
  assert.equal(G.horas(G.franjasDe('2026-12-21', DATOS)[1]), 'de 16:00 a 20:00');
  assert.deepEqual(ids('2026-12-16'), ['maestranza', 'caac']);
  assert.equal(G.horas(G.franjasDe('2027-07-07', DATOS)[0]), 'de 17:30 a 21:30');
  assert.deepEqual(ids('2026-12-17'), ['caac']);
  assert.deepEqual(ids('2026-12-18'), ['lebrija', 'caac']);
  assert.deepEqual(ids('2027-07-09'), ['caac']);
  assert.deepEqual(ids('2027-08-02'), ['pilatos', 'duenas']);
  assert.deepEqual(ids('2026-12-07'), []);
  assert.deepEqual(ids('2026-12-25'), []);
  assert.deepEqual(ids('2027-10-11'), ['duenas', 'bucarelli']);
  assert.deepEqual(ids('2028-01-09'), []);
});

test('lo de hoy: las que quedan y, si no, las de mañana', () => {
  // Miércoles 16 a las 19:45 en Sevilla (UTC+1).
  let g = G.delDia(new Date('2026-12-16T19:45:00+01:00'), DATOS);
  assert.equal(g.esHoy, true);
  assert.deepEqual(g.franjas.map((f) => f.id), ['caac']);
  assert.equal(G.enCurso(g.franjas[0], g.minuto), true);
  g = G.delDia(new Date('2026-12-20T19:00:00+01:00'), DATOS);
  assert.equal(g.esHoy, false);
  assert.equal(g.fecha, '2026-12-21');
});

test('las listas escritas en el HTML están al día', () => {
  const html = readFileSync(new URL('../gratis-hoy/index.html', import.meta.url), 'utf8');
  assert.equal(conBloque(html), html, 'node tool/generar_gratis.mjs');
  assert.match(html, /<h3>Lunes<\/h3>/);
  assert.match(html, /Palacio Bucarelli<\/a>, de 17:00 a 21:00 en verano y de 16:00 a 20:00 en invierno \(no en agosto\)/);
});

test('está en el sitemap', () => {
  const xml = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
  assert.match(xml, /https:\/\/sevitime\.com\/gratis-hoy\//);
});

const APP = new URL('../../sevitime/lib/data/gratis_sevilla.dart', import.meta.url);
test('los datos son los mismos que en la app', { skip: !existsSync(APP) && 'sin el repo de la app al lado' }, () => {
  const dart = readFileSync(APP, 'utf8');
  const i = dart.indexOf("r'''\n") + 5;
  assert.equal(dart.slice(i, dart.indexOf("''';", i)), TEXTO);
});

// La guía de Supabase (17-dic-2026): manda si no es más vieja.
test('la guía de Supabase se usa si es más nueva, y no si es más vieja o está rota', () => {
  const nueva = { ...DATOS, verificado: '2027-03-01', fuente: 'Prueba' };
  assert.equal(G.elegirDatos(DATOS, JSON.stringify(nueva)).fuente, 'Prueba');
  const vieja = { ...nueva, verificado: '2026-01-01' };
  assert.equal(G.elegirDatos(DATOS, JSON.stringify(vieja)), DATOS);
  assert.equal(G.elegirDatos(DATOS, '{}'), DATOS);
  assert.equal(G.elegirDatos(DATOS, null), DATOS);
});

test('la página no enseña huecos sin rellenar', async () => {
  const { bloque } = await import('./generar_gratis.mjs');
  assert.doesNotMatch(bloque(), /undefined|null|NaN/);
});

test('visitas a una hora fija: en marcha solo en su minuto, y en la lista hasta entonces', () => {
  const duenas = G.franjasDe('2026-12-21', DATOS).find((f) => f.id === 'duenas');
  assert.deepEqual([960, 990, 1020, 1021].map((m) => G.enCurso(duenas, m)), [true, false, true, false]);
  const lista = (hora) => G.delDia(new Date('2026-12-18T' + hora + ':00+01:00'), DATOS).franjas.map((f) => f.id);
  assert.ok(lista('10:00').includes('lebrija'));
  assert.ok(!lista('10:01').includes('lebrija'));
  assert.equal(G.delDia(new Date('2026-12-19T20:00:00+01:00'), DATOS).esHoy, false);
});

test('borrar tu reseña no toca la del negocio anterior', () => {
  const js = readFileSync(new URL('../lugar/resena.js', import.meta.url), 'utf8');
  assert.match(js, /from\('resenas'\)\.delete\(\)[\s\S]{0,120}\.eq\('epoca_anterior', false\)/);
});
