// Pruebas de eventos/secciones.js. Son los MISMOS casos que
// test/utils/secciones_eventos_test.dart en la app: si cambias uno, cambia
// el otro.
//
//   node --test tool/secciones_eventos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

await import('../eventos/clave.js');
await import('../eventos/para_ninos.js');
await import('../eventos/secciones.js');
const S = globalThis.SeviSecciones;

// Semana del 16 al 22 de noviembre de 2026: martes 17, viernes 20, domingo 22.
const d = (a, m, dia, h = 0, min = 0) => globalThis.SeviClave.instanteDesdeMadrid(a, m, dia, h, min);
const ev = (nombre, inicio, mas = {}) => ({
  nombre, inicio: inicio.toISOString(), lugar: 'Sala X', categoria: 'Música', ...mas,
  ...(mas.fin ? { fin: mas.fin.toISOString() } : {}),
});
const martes = d(2026, 11, 17, 10);
const secc = (evs, o = {}) => S.seccionar(evs, { ahora: martes, ...o });
const claves = (s) => s.map((x) => x.clave);
const de = (s, clave) => s.find((x) => x.clave === clave);
const nombres = (s) => s.elementos.map((e) => (e.evento ? e.evento.nombre : 'grupo:' + e.lugar));

test('el orden de las secciones y lo que va en cada una', () => {
  const s = secc([
    ev('hoy', d(2026, 11, 17, 21)),
    ev('viernes noche', d(2026, 11, 20, 19)),
    ev('viernes mediodía', d(2026, 11, 20, 12)),
    ev('domingo', d(2026, 11, 22, 12)),
    ev('lunes', d(2026, 11, 23, 20)),
    ev('en tres semanas', d(2026, 12, 8, 20)),
    ev('en tres meses', d(2027, 2, 10, 20)),
  ]);
  assert.deepEqual(claves(s), ['hoy', 'finde', 'proximos', 'mes', 'adelante']);
  assert.deepEqual(nombres(de(s, 'finde')), ['viernes noche', 'domingo']);
  assert.deepEqual(nombres(de(s, 'proximos')), ['viernes mediodía', 'lunes']);
  assert.equal(de(s, 'finde').titulo, 'Este finde');
});

test('en hoy, primero lo que empieza hoy y luego lo que antes se acaba', () => {
  const s = secc([
    ev('luces', d(2026, 10, 27, 17), { fin: d(2027, 1, 6) }),
    ev('mercado', d(2026, 11, 5, 10), { fin: d(2026, 11, 19) }),
    ev('concierto', d(2026, 11, 17, 21)),
    ev('teatro', d(2026, 11, 17, 19)),
  ]);
  assert.deepEqual(nombres(de(s, 'hoy')), ['teatro', 'concierto', 'mercado', 'luces']);
});

test('viernes a las 20:00: lo de esa noche va en hoy, no también en el finde', () => {
  const s = secc([ev('esta noche', d(2026, 11, 20, 22)), ev('sábado', d(2026, 11, 21, 20))],
    { ahora: d(2026, 11, 20, 20) });
  assert.deepEqual(nombres(de(s, 'hoy')), ['esta noche']);
  assert.deepEqual(nombres(de(s, 'finde')), ['sábado']);
  assert.equal(de(s, 'finde').titulo, 'Lo que queda del finde');
});

test('el domingo: lo que queda del finde sin lo de hoy, y el lunes ya es próximos días', () => {
  const s = secc([ev('domingo tarde', d(2026, 11, 22, 19)), ev('lunes', d(2026, 11, 23, 20))],
    { ahora: d(2026, 11, 22, 10) });
  assert.deepEqual(nombres(de(s, 'hoy')), ['domingo tarde']);
  assert.equal(de(s, 'finde'), undefined);
  assert.deepEqual(nombres(de(s, 'proximos')), ['lunes']);
});

test('un evento de varios días que empezó ayer y acaba mañana está en hoy', () => {
  const s = secc([ev('feria', d(2026, 11, 16, 10), { fin: d(2026, 11, 18, 22) })]);
  assert.deepEqual(nombres(de(s, 'hoy')), ['feria']);
});

test('lo que ya terminó no sale', () => {
  const s = secc([
    ev('ayer', d(2026, 11, 16, 20)),
    ev('esta mañana', d(2026, 11, 17, 8), { fin: d(2026, 11, 17, 9) }),
  ]);
  assert.deepEqual(de(s, 'hoy').elementos, []);
});

test('hoy aparece aunque esté vacía; las demás, solo si tienen algo', () => {
  const s = secc([ev('lejos', d(2027, 3, 1, 20))]);
  assert.deepEqual(claves(s), ['hoy', 'adelante']);
  assert.equal(de(s, 'hoy').total, 0);
});

test('a partir del mes, una sala con 3 o más se junta en un grupo; con menos, sueltos', () => {
  const s = secc([
    ...[0, 1, 2, 3].map((i) => ev('Maestranza ' + i, d(2027, 1, 10 + i, 20), { lugar: 'Teatro de la Maestranza' })),
    ev('Malandar 1', d(2027, 1, 12, 22), { lugar: 'Sala Malandar' }),
    ev('Malandar 2', d(2027, 1, 20, 22), { lugar: 'Sala Malandar' }),
  ]);
  const a = de(s, 'adelante');
  assert.deepEqual(nombres(a), ['grupo:Teatro de la Maestranza', 'Malandar 1', 'Malandar 2']);
  assert.equal(a.elementos[0].eventos.length, 4);
  assert.equal(a.total, 6);
});

test('en hoy y el finde no se agrupa aunque haya 3 en la misma sala', () => {
  const s = secc([18, 19, 20].map((h) => ev('taller ' + h, d(2026, 11, 17, h), { lugar: 'Fibes' })));
  assert.ok(de(s, 'hoy').elementos.every((e) => e.evento));
});

test('los filtros de tiempo', () => {
  const evs = [ev('hoy', d(2026, 11, 17, 21)), ev('sábado', d(2026, 11, 21, 20)),
    ev('lunes', d(2026, 11, 23, 20)), ev('diciembre', d(2026, 12, 8, 20))];
  assert.deepEqual(claves(secc(evs, { filtro: 'semana' })), ['hoy', 'finde', 'proximos']);
  assert.deepEqual(claves(secc(evs, { filtro: 'hoy' })), ['hoy']);
  assert.deepEqual(claves(secc(evs, { filtro: 'finde' })), ['finde']);
});

test('la categoría filtra, y «Con niños» deja solo lo de niños', () => {
  const evs = [ev('concierto', d(2026, 11, 17, 21)),
    ev('teatro', d(2026, 11, 17, 22), { categoria: 'Cultura' }),
    ev('Teatro infantil', d(2026, 11, 17, 18)),
    ev('Setalandia', d(2026, 11, 17, 11), { categoria: 'Infantil' })];
  assert.deepEqual(nombres(de(secc(evs, { categoria: 'Cultura' }), 'hoy')), ['teatro']);
  assert.deepEqual(nombres(de(secc(evs, { ninos: true }), 'hoy')), ['Setalandia', 'Teatro infantil']);
});

test('cerca de mí: a 5 km o menos, y fuera los que no tienen coordenadas', () => {
  const s = secc([
    ev('al lado', d(2026, 11, 17, 21), { lat: 37.39, lon: -5.995 }),
    ev('a 6 km', d(2026, 11, 17, 22), { lat: 37.39 + 0.054, lon: -5.995 }),
    ev('sin sitio', d(2026, 11, 17, 23)),
  ], { cercaDe: { lat: 37.389, lon: -5.995 } });
  assert.deepEqual(nombres(de(s, 'hoy')), ['al lado']);
});

test('cambio de hora (25-oct-2026): lo de las 23:30 del domingo es del finde, y ese día, de hoy', () => {
  const evs = [ev('noche', d(2026, 10, 25, 23, 30))];
  assert.deepEqual(nombres(de(secc(evs, { ahora: d(2026, 10, 19, 10) }), 'finde')), ['noche']);
  assert.deepEqual(nombres(de(secc(evs, { ahora: d(2026, 10, 25, 10) }), 'hoy')), ['noche']);
});

test('un concierto de las 23:00 sin hora de fin sigue en hoy pasada la medianoche', () => {
  const s = secc([ev('concierto', d(2026, 11, 17, 23))], { ahora: d(2026, 11, 18, 0, 30) });
  assert.deepEqual(nombres(de(s, 'hoy')), ['concierto']);
});

test('en curso, y la hora es la de Sevilla sea cual sea la del visitante', () => {
  assert.equal(S.enCurso(ev('x', d(2026, 11, 16), { fin: d(2026, 11, 18) }), martes), true);
  // Un concierto de las 21:00 no está en curso por la mañana.
  assert.equal(S.enCurso(ev('x', d(2026, 11, 17, 21)), d(2026, 11, 17, 10)), false);
  assert.equal(S.enCurso(ev('x', d(2026, 11, 17, 21)), d(2026, 11, 17, 22)), true);
  assert.equal(S.enCurso(ev('x', d(2026, 11, 17)), d(2026, 11, 17, 10)), true);
  assert.equal(S.enCurso(ev('x', d(2026, 11, 18, 21)), martes), false);
  assert.equal(S.enSevilla('2026-12-27T20:30:00Z').toISOString(), '2026-12-27T21:30:00.000Z');
  assert.equal(S.enSevilla('2027-07-01T20:30:00Z').toISOString(), '2027-07-01T22:30:00.000Z');
});

test('lo que ya está en marcha dice hasta cuándo', () => {
  const largo = ev('x', d(2026, 11, 10), { fin: d(2026, 11, 20, 23, 59) });
  assert.equal(S.etiquetaAhora(largo, d(2026, 11, 17, 10)), 'Hasta el 20 nov');
  assert.equal(S.etiquetaAhora(largo, d(2026, 11, 19, 10)), 'Hasta mañana');
  assert.equal(S.etiquetaAhora(largo, d(2026, 11, 20, 10)), 'Último día');
  // Las luces se apagan a la 1:00: su último día es el de antes.
  const luces = ev('x', d(2026, 11, 10, 18), { fin: d(2026, 11, 21, 1) });
  assert.equal(S.etiquetaAhora(luces, d(2026, 11, 20, 10)), 'Último día');
  assert.equal(S.etiquetaAhora(ev('x', d(2026, 11, 17)), d(2026, 11, 17, 10)), 'Hoy');
  const noche = ev('x', d(2026, 11, 17, 22), { fin: d(2026, 11, 18, 2) });
  assert.equal(S.etiquetaAhora(noche, d(2026, 11, 17, 23)), 'En curso');
  assert.equal(S.etiquetaAhora(noche, d(2026, 11, 17, 10)), '');
});

test('los chips de cuándo escritos en el HTML son los que pinta eventos.js', () => {
  const html = readFileSync(new URL('../eventos/index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../eventos/eventos.js', import.meta.url), 'utf8');
  const enHtml = [...html.split('id="chips-cuando"')[1].split('</div>')[0].matchAll(/data-id="(\w+)">([^<]+)</g)].map((m) => [m[1], m[2]]);
  const enJs = [...js.split('const CUANDO')[1].split('];')[0].matchAll(/id: '(\w+)', etiqueta: '([^']+)'/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(enHtml, enJs);
});
