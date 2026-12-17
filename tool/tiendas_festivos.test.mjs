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

const diasDe = (anio) => {
  const lista = [];
  for (let d = new Date(Date.UTC(anio, 0, 1, 12)); d.getUTCFullYear() === anio; d.setUTCDate(d.getUTCDate() + 1)) {
    lista.push(d.toISOString().slice(0, 10));
  }
  return lista;
};

for (const anio of [2026, 2027]) {
  test(`${anio}: 16 días de apertura en cada pueblo y 12 festivos comunes`, () => {
    for (const m of C.MUNICIPIOS) {
      assert.equal(diasDe(anio).filter((f) => C.diaComercial(f, m)?.apertura).length, 16, m);
    }
    assert.equal(Object.keys(C.FESTIVOS_COMUNES).filter((f) => f.startsWith(String(anio))).length, 12);
  });
}

test('están los 106 municipios', () => {
  assert.equal(C.MUNICIPIOS.length, 106);
});

test('la permuta de Sevilla: abre el 8 de diciembre y no el 26 de julio', () => {
  assert.equal(C.diaComercial('2026-12-08').apertura, true);
  assert.equal(C.diaComercial('2026-07-26'), null);
  // En Osuna, al revés.
  assert.equal(C.diaComercial('2026-12-08', 'Osuna').apertura, false);
  assert.equal(C.diaComercial('2026-07-26', 'Osuna').apertura, true);
});

test('la Feria es de la capital; Dos Hermanas tiene sus fiestas', () => {
  assert.equal(C.diaComercial('2027-04-14').festivo, 'Miércoles de Feria');
  assert.equal(C.diaComercial('2027-04-14', 'Dos Hermanas'), null);
  assert.equal(C.diaComercial('2027-07-26', 'Dos Hermanas').festivo, 'Fiesta local');
});

test('sin pueblo: lo de la mayoría y dónde no es así', () => {
  const r = C.respuestaProvincia(sevilla('2026-12-08T12:00'));
  assert.equal(r.titulo, 'Hoy es festivo');
  assert.ok(r.texto.includes('En casi toda la provincia cierran'));
  assert.ok(r.texto.endsWith('No es así en Sevilla capital: elige tu municipio para verlo.'));
  assert.deepEqual(C.respuestaProvincia(sevilla('2026-12-12T12:00')), {
    titulo: 'Mañana abren las tiendas',
    texto: 'Domingo de apertura. En toda la provincia pueden abrir los centros comerciales y las tiendas grandes.',
  });
});

test('los textos dicen el pueblo', () => {
  assert.equal(C.respuesta(sevilla('2026-12-08T12:00'), 'Osuna').texto,
    'Festivo: La Inmaculada. En Osuna cierran los centros comerciales y las tiendas grandes; las pequeñas pueden abrir.');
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
const PUEBLOS = new URL('../../sevitime/lib/data/calendario_pueblos.dart', import.meta.url);
test('los días son los mismos que en la app', { skip: !existsSync(APP) && 'sin el repo de la app al lado' }, () => {
  const dart = readFileSync(APP, 'utf8');
  const trozo = (src, nombre, fin = '\n};') => src.slice(src.indexOf(nombre), src.indexOf(fin, src.indexOf(nombre)));
  const mapa = (t) => Object.fromEntries([...t.matchAll(/'(\d{4}-\d{2}-\d{2})': '([^']+)'/g)].map((m) => [m[1], m[2]]));
  const fechas = (t) => [...t.matchAll(/'(\d{4}-\d{2}-\d{2})'/g)].map((m) => m[1]);
  assert.deepEqual(C.FESTIVOS_COMUNES, mapa(trozo(dart, 'const _festivosComunes')));
  assert.deepEqual(C.NOMBRES_LOCALES_CAPITAL, mapa(trozo(dart, 'const _nombresLocalesCapital')));
  assert.deepEqual(C.APERTURAS_JUNTA, fechas(trozo(dart, 'const _aperturasJunta')));
  // Desde el 17-dic-2026 el calendario de la app va en `calendarioIncluido`
  // (y en `app_config`); su fecha final es la de `hasta:`.
  assert.match(trozo(dart, 'final calendarioIncluido', '\n);'), /hasta: DateTime\(2027, 12, 31\)/);

  const pueblos = readFileSync(PUEBLOS, 'utf8');
  assert.deepEqual(C.MUNICIPIOS, [...trozo(pueblos, 'const municipiosProvincia', '\n];').matchAll(/'([^']+)'/g)].map((m) => m[1]).slice(0));
  const fl = {};
  for (const [, anio, cuerpo] of trozo(pueblos, 'const fiestasLocales').matchAll(/(\d{4}): \{([\s\S]*?)\n  \}/g)) {
    fl[anio] = Object.fromEntries([...cuerpo.matchAll(/'([^']+)': \[([^\]]*)\]/g)].map((m) => [m[1], fechas(m[2])]));
  }
  assert.deepEqual(C.FIESTAS_LOCALES, fl);
  const perm = Object.fromEntries([...trozo(pueblos, 'const permutasApertura').matchAll(/'([^']+)': \{([\s\S]*?)\}/g)]
    .map((m) => [m[1], mapa(m[2])]));
  assert.deepEqual(C.PERMUTAS, perm);
});

// El calendario de Supabase (17-dic-2026): manda si no es más viejo.
test('el calendario de Supabase se usa si es más nuevo, y no si es más viejo o está roto', () => {
  const copia = JSON.parse(JSON.stringify({
    actualizado: C.ACTUALIZADO, hasta: C.HASTA,
    festivosComunes: C.FESTIVOS_COMUNES, nombresLocalesCapital: C.NOMBRES_LOCALES_CAPITAL,
    aperturasJunta: C.APERTURAS_JUNTA, fiestasLocales: C.FIESTAS_LOCALES, permutas: C.PERMUTAS,
  }));
  assert.equal(C.diaComercial('2027-02-10'), null);

  const vieja = { ...copia, actualizado: '2026-01-01', festivosComunes: { ...copia.festivosComunes, '2027-02-10': 'Prueba' } };
  assert.equal(C.usarRemoto(JSON.stringify(vieja)), false);
  assert.equal(C.usarRemoto('no es json'), false);
  assert.equal(C.diaComercial('2027-02-10'), null);

  const nueva = { ...vieja, actualizado: '2027-01-15' };
  assert.equal(C.usarRemoto(JSON.stringify(nueva)), true);
  assert.equal(C.diaComercial('2027-02-10').festivo, 'Prueba');

  // Se deja como estaba para los demás tests.
  assert.equal(C.usarRemoto(JSON.stringify(copia)), true);
  assert.equal(C.diaComercial('2027-02-10'), null);
});
