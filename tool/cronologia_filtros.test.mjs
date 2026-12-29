// Los filtros y los grupos de «Qué pasa». Los mismos casos que
// `test/utils/filtro_cronologia_test.dart` en la app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const window = {};
vm.runInContext(
  readFileSync(new URL('../cronologia/comun.js', import.meta.url), 'utf8'),
  vm.createContext({ window, console }),
);
const C = window.SeviCrono;

const i = (tipo, sitio, mas = {}) => ({
  tipo, sitio, municipio: 'Umbrete', place_key: '37.1_-6.1',
  cuando: '2026-12-20T12:00:00+01:00', ...mas,
});

test('cada filtro deja lo suyo', () => {
  const todas = [i('resena', 'A'), i('lugar', 'B'), i('lugar_nuevo', 'C'),
    i('lugar_renombrado', 'D'), i('aviso_cerrado', 'E')];
  const con = (f) => todas.filter((x) => C.pasaFiltro(x, f)).map((x) => x.sitio).join('');
  assert.equal(con('todo'), 'ABCDE');
  assert.equal(con('gente'), 'ABE');
  assert.equal(con('sitios'), 'BC');
  assert.equal(con('cambios'), 'DE');
});

test('la capital: lo que no tiene sitio no se esconde', () => {
  assert.equal(C.esDeLaCapital(i('resena', 'A', { municipio: 'Sevilla' })), true);
  assert.equal(C.esDeLaCapital(i('resena', 'A')), false);
  assert.equal(C.esDeLaCapital(i('ruta', 'R', { municipio: null, place_key: null })), true);
  assert.equal(C.esDeLaCapital(i('resena', 'A', { municipio: null })), false);
});

test('tres del mismo pueblo en 24 horas se juntan donde está la primera', () => {
  const g = C.agrupar([
    i('lugar_nuevo', 'Uno'), i('resena', 'Bar'), i('lugar_nuevo', 'Dos'),
    i('lugar_nuevo', 'Tres'),
    i('lugar_nuevo', 'Otro día', { cuando: '2026-12-19T12:00:00+01:00' }),
    i('lugar_nuevo', 'Otro pueblo', { municipio: 'Utrera' }),
  ]);
  assert.equal(g.length, 4);
  assert.equal(C.tituloDeGrupo(g[0]), '3 sitios nuevos en Umbrete');
  assert.equal(C.nombresDeGrupo(g[0]), 'Uno, Dos y 1 más');
  assert.equal(C.agrupar([i('lugar_nuevo', 'Uno'), i('lugar_nuevo', 'Dos')]).length, 2);
});

test('pasar de medianoche no parte la tanda', () => {
  const a = (cuando) => i('lugar_nuevo', 'S', { cuando });
  const g = C.agrupar([
    a('2026-12-27T01:29:00+01:00'), a('2026-12-27T00:42:00+01:00'),
    a('2026-12-26T13:32:00+01:00'), a('2026-12-23T20:32:00+01:00'),
  ]);
  assert.equal(g.map((x) => x.length).join(), '3,1');
});
