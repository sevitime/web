// La portada (22-dic-2026): el cielo según la hora de Sevilla y lo que cambia
// solo (tiempo, días que faltan, lo que empieza hoy y mañana).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import '../cielo.js';
import '../portada.js';

const C = globalThis.SeviCielo;
const P = globalThis.SeviPortada;
const t = (s) => Date.parse(s);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('la salida y la puesta, como las da Open-Meteo (dos minutos de margen)', () => {
  const s = C.salidaYPuesta(t('2026-12-22T12:00:00+01:00'));
  assert.ok(Math.abs(s.salida - t('2026-12-22T08:34:00+01:00')) <= 120000);
  assert.ok(Math.abs(s.puesta - t('2026-12-22T18:10:00+01:00')) <= 120000);
});

test('cada momento del día tiene su cielo, también en verano', () => {
  const fase = (s) => C.fase(t(s));
  assert.equal(fase('2026-12-22T03:00:00+01:00'), 'noche');
  assert.equal(fase('2026-12-22T08:40:00+01:00'), 'alba');
  assert.equal(fase('2026-12-22T13:00:00+01:00'), 'dia');
  assert.equal(fase('2026-12-22T17:35:00+01:00'), 'dorada');
  assert.equal(fase('2026-12-22T18:20:00+01:00'), 'ocaso');
  assert.equal(fase('2026-12-22T22:00:00+01:00'), 'noche');
  assert.equal(fase('2027-06-21T21:30:00+02:00'), 'dorada');
  assert.equal(fase('2027-06-21T00:30:00+02:00'), 'noche');
});

test('la luna: llena el 24-dic-2026 y nueva dos semanas después', () => {
  assert.ok(C.luna(t('2026-12-24T01:28:00Z')).luz > 0.98);
  assert.ok(C.luna(t('2027-01-07T20:00:00Z')).luz < 0.03);
});

test('lo siguiente que hace el sol', () => {
  const s = (x) => P.textoSol(t(x), C);
  assert.match(s('2026-12-22T06:00:00+01:00'), /^Amanece a las 8:3\d\.$/);
  assert.match(s('2026-12-22T12:00:00+01:00'), /^El sol se pone a las 18:(09|10)\.$/);
  assert.match(s('2026-12-22T22:00:00+01:00'), /^Mañana amanece a las 8:3\d\.$/);
  // Pasada la medianoche ya es hoy.
  assert.match(s('2026-12-23T00:30:00+01:00'), /^Amanece a las/);
});

test('el tiempo, y nada si no llega', () => {
  assert.equal(P.textoTiempo({ temperature_2m: 12.4, weather_code: 0 }), '12 grados y despejado.');
  assert.equal(P.textoTiempo({ temperature_2m: 1.2, weather_code: 61 }), '1 grado y lloviendo.');
  assert.equal(P.textoTiempo({ temperature_2m: -0.3, weather_code: 3 }), '0 grados y nublado.');
  assert.equal(P.textoTiempo(null), '');
});

test('los días que faltan se cuentan en Sevilla', () => {
  const n = (s) => P.cuanto(P.diasHasta('2027-01-05', t(s)));
  assert.equal(n('2026-12-22T23:59:00+01:00'), 'En 14 días');
  assert.equal(n('2027-01-04T00:01:00+01:00'), 'Mañana');
  assert.equal(n('2027-01-05T20:00:00+01:00'), 'Hoy');
});

test('hoy y mañana: ni lo empezado, ni lo que no trae hora, ni repetidos', () => {
  const e = (nombre, inicio) => ({ nombre, inicio });
  const r = P.proximos([
    e('Pasado', '2026-12-24T18:00:00+01:00'),
    e('Mañana', '2026-12-23T11:00:00+01:00'),
    e('Sin hora', '2026-12-23T00:00:00+01:00'),
    e('Empezado', '2026-12-22T10:00:00+01:00'),
    e('Tarde', '2026-12-22T20:00:00+01:00'),
    e('TARDE', '2026-12-22T21:00:00+01:00'),
  ], t('2026-12-22T12:00:00+01:00'), 4);
  assert.deepEqual(r.map((x) => [x.evento.nombre, x.cuando, x.hora]),
    [['Tarde', 'Hoy', '20:00'], ['Mañana', 'Mañana', '11:00']]);
  assert.deepEqual(P.proximos(null, 0, 4), []);
  // El domingo del cambio de hora dura 25 horas.
  assert.equal(P.proximos([e('Lunes', '2026-10-26T11:00:00+01:00')],
    t('2026-10-25T00:30:00+02:00'), 4)[0].cuando, 'Mañana');
});

test('el cielo se pone antes de pintar, y lo de temporada lleva su fecha', () => {
  assert.match(html, /<script src="\/cielo\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.ok(html.indexOf('/cielo.js') < html.indexOf('<body'));
  for (const a of html.match(/<a class="fecha"[^>]*>/g)) {
    assert.match(a, /data-hasta="[^"]+" data-dia="\d{4}-\d{2}-\d{2}"/);
  }
});

test('los códigos raros de alguna fuente se leen bien', () => {
  assert.equal(P.limpio('Yo quiero ser&#8230; &amp; más'), 'Yo quiero ser… & más');
});
