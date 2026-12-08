// Pruebas de farmacias-de-guardia/guardias.js. Son los MISMOS casos que
// test/utils/guardias_test.dart en la app: si cambias uno, cambia el otro.
//
//   node --test tool/guardias.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../farmacias-de-guardia/guardias.js');
const G = globalThis.SeviGuardias;

// Hora de Sevilla en diciembre = UTC+1.
const sevilla = (iso) => new Date(iso + '+01:00');
const lunes7 = '2026-12-07';
const lunes30 = '2026-11-30';

test('de día entre semana es la guardia de día, hasta las 22:00', () => {
  const m = G.momentoGuardia(sevilla('2026-12-09T12:00'));
  assert.equal(m.franja, 'dia');
  assert.equal(m.dia, 3);
  assert.equal(m.semana, lunes7);
  assert.deepEqual(m.hasta, { fecha: '2026-12-09', hora: '22:00' });
});

test('las 9:30 ya son de día y las 22:00 ya son de noche', () => {
  assert.equal(G.momentoGuardia(sevilla('2026-12-09T09:29')).franja, 'noche');
  assert.equal(G.momentoGuardia(sevilla('2026-12-09T09:30')).franja, 'dia');
  assert.equal(G.momentoGuardia(sevilla('2026-12-09T21:59')).franja, 'dia');
  assert.equal(G.momentoGuardia(sevilla('2026-12-09T22:00')).franja, 'noche');
});

test('el domingo de día es la guardia de domingo', () => {
  const m = G.momentoGuardia(sevilla('2026-12-13T17:00'));
  assert.equal(m.franja, 'domingo');
  assert.equal(m.semana, lunes7);
});

test('de madrugada vale la guardia de noche de ayer', () => {
  const m = G.momentoGuardia(sevilla('2026-12-10T03:00'));
  assert.equal(m.franja, 'noche');
  assert.equal(m.dia, 3);
  assert.deepEqual(m.hasta, { fecha: '2026-12-10', hora: '9:30' });
});

test('el lunes de madrugada vale la del domingo, de la semana anterior', () => {
  const m = G.momentoGuardia(sevilla('2026-12-07T02:00'));
  assert.equal(m.dia, 7);
  assert.equal(m.semana, lunes30);
  assert.deepEqual(G.semanasAPedir(m), ['2026-11-23', lunes30, lunes7]);
});

test('el día del cambio de hora no se descuadra', () => {
  // 26-oct-2026 a la 1:00 en Sevilla (ya en invierno, UTC+1).
  const m = G.momentoGuardia(new Date('2026-10-26T01:00+01:00'));
  assert.equal(m.fecha, '2026-10-25');
  assert.equal(m.semana, '2026-10-19');
});

test('quien mira desde otra zona horaria ve la hora de Sevilla', () => {
  // 23:30 en Sevilla son las 17:30 en Nueva York: sigue siendo de noche.
  assert.equal(G.momentoGuardia(new Date('2026-12-09T17:30-05:00')).franja, 'noche');
});

const f = (franja, semana, dias, direccion) => ({ franja, semana, dias, direccion });
const todas = [
  f('dia', lunes7, [1, 2, 3, 4, 5, 6], 'Todos los días'),
  f('dia', lunes7, [1, 2], 'Solo el festivo'),
  f('dia', lunes7, [3, 4, 5, 6], 'Excepto el festivo'),
  f('noche', lunes7, [1, 2, 3, 4, 5, 6, 7], 'Noche fija'),
  f('noche', lunes7, [3], 'Solo el miércoles de noche'),
  f('noche', lunes30, [7], 'Domingo 6 de noche'),
  f('domingo', lunes7, [7], 'Domingo'),
];
const en = (iso) => G.deGuardiaEn(todas, sevilla(iso)).map((x) => x.direccion);

test('el festivo salen las suyas y no las de «excepto»', () => {
  assert.deepEqual(en('2026-12-08T12:00'), ['Todos los días', 'Solo el festivo']);
});
test('un día normal salen las de siempre y las de «excepto»', () => {
  assert.deepEqual(en('2026-12-09T12:00'), ['Todos los días', 'Excepto el festivo']);
});
test('la noche del miércoles sigue el jueves de madrugada', () => {
  assert.deepEqual(en('2026-12-10T04:00'), ['Noche fija', 'Solo el miércoles de noche']);
});
test('el lunes de madrugada sale la noche del domingo anterior', () => {
  assert.deepEqual(en('2026-12-07T04:00'), ['Domingo 6 de noche']);
});
test('el domingo de día, solo las de domingo', () => {
  assert.deepEqual(en('2026-12-13T12:00'), ['Domingo']);
});

// Lebrija: de 9:00 a 21:00.
const lebrija = [
  { franja: 'dia', semana: lunes7, dias: [3], direccion: 'Día', abre: 540, cierra: 1260 },
  { franja: 'noche', semana: lunes7, dias: [3], direccion: 'Noche', abre: 540, cierra: 1260 },
];
const enLebrija = (iso) => G.deGuardiaEn(lebrija, sevilla(iso)).map((x) => x.direccion);

test('a las 21:30 ya es la de noche, aunque en la capital sea de día', () => {
  assert.equal(G.momentoGuardia(sevilla('2026-12-09T21:30')).franja, 'dia');
  assert.deepEqual(enLebrija('2026-12-09T21:30'), ['Noche']);
});

test('a las 9:10 ya es la de día', () => {
  assert.deepEqual(enLebrija('2026-12-09T09:10'), ['Día']);
  assert.deepEqual(enLebrija('2026-12-09T08:50'), []);
  assert.deepEqual(enLebrija('2026-12-10T08:50'), ['Noche']);
});

test('cada una dice hasta cuándo con su hora', () => {
  assert.equal(G.textoHastaDe(lebrija[0], sevilla('2026-12-09T12:00')), 'Hasta las 21:00');
  assert.equal(G.textoHastaDe(lebrija[1], sevilla('2026-12-09T23:00')), 'Hasta mañana a las 9:00');
  assert.equal(G.textoHastaDe(lebrija[1], sevilla('2026-12-10T03:00')), 'Hasta las 9:00');
});

test('textoFranja', () => {
  assert.equal(G.textoFranja(G.momentoGuardia(sevilla('2026-12-09T12:00'))), 'Abiertas sin cerrar a mediodía');
  assert.equal(G.textoFranja(G.momentoGuardia(sevilla('2026-12-09T23:00'))), 'Guardia de noche');
  assert.equal(G.textoFranja(G.momentoGuardia(sevilla('2026-12-13T12:00'))), 'Guardia de domingo');
});

test('los pueblos, por orden y con la capital nombrada', () => {
  const ps = G.pueblosDeGuardia([{ municipio: 'Écija' }, { municipio: 'Sevilla' }, { municipio: 'Camas' }, {}]);
  assert.deepEqual(ps, ['Camas', 'Écija', 'Sevilla']);
  assert.equal(G.nombreDePueblo('Sevilla'), 'Sevilla capital');
});

test('separa la calle de las indicaciones', () => {
  assert.equal(G.calle('Luis Montoto, 85 - Frente Clínica Santa Isabel'), 'Luis Montoto, 85');
  assert.equal(G.indicaciones('Luis Montoto, 85 - Frente Clínica Santa Isabel'), 'Frente Clínica Santa Isabel');
  assert.equal(G.calle('Menendez Pelayo, 12. Frente Jardines Murillo'), 'Menendez Pelayo, 12');
  const p = 'Avda. Ntra. Sra. de las Mercedes, 8. (Antigua General Merry)';
  assert.equal(G.calle(p), 'Avda. Ntra. Sra. de las Mercedes, 8');
  assert.equal(G.indicaciones(p), 'Antigua General Merry');
  assert.equal(G.calle('Pastor Y Landero,33- Centro entre Reyes Católicos'), 'Pastor Y Landero,33');
  const s = 'Avda. Juan XXIII. Bl. Romegosa. Frente Parque Amate';
  assert.equal(G.calle(s), 'Avda. Juan XXIII. Bl. Romegosa');
  assert.equal(G.indicaciones(s), 'Frente Parque Amate');
  assert.equal(G.calle('Plaza Alfalfa, 11'), 'Plaza Alfalfa, 11');
  assert.equal(G.indicaciones('Plaza Alfalfa, 11'), null);
});

test('el teléfono, de tres en tres', () => {
  assert.equal(G.telefonoLegible('954580798'), '954 580 798');
});

test('por cercanía, las que no tienen ubicación al final', () => {
  const l = [
    { direccion: 'lejos', lat: 37.40, lon: -5.92 },
    { direccion: 'sin' },
    { direccion: 'cerca', lat: 37.3803, lon: -5.9870 },
  ];
  assert.deepEqual(G.ordenar(l, 37.3818, -5.9937).map((x) => x.direccion), ['cerca', 'lejos', 'sin']);
});
