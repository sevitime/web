// Pruebas de tiendas-festivos/calendario.js. Los textos son los MISMOS casos
// que test/data/calendario_comercial_test.dart en la app, y si está el repo
// de la app al lado, se comprueba que los días coinciden con los suyos.
//
//   node --test tool/tiendas_festivos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

await import('../tiendas-festivos/calendario.js');
await import('../tiendas-festivos/centros.js');
const C = globalThis.SeviComercio;
const { CENTROS, centrosDelDia, ahora } = globalThis.SeviCentros;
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
  assert.deepEqual(C.estadoProvincia('2026-12-08'),
    { fecha: '2026-12-08', tipo: 'cierra', festivo: 'La Inmaculada', otros: ['Sevilla capital'] });
  assert.deepEqual(C.estadoProvincia('2026-12-20'),
    { fecha: '2026-12-20', tipo: 'abre', festivo: null, otros: [] });
});

test('cada día tiene respuesta: laborable, de apertura o cerrado', () => {
  assert.equal(C.estado('2026-12-18').tipo, 'normal');
  assert.equal(C.estado('2026-12-20').tipo, 'abre');
  assert.equal(C.estado('2027-02-07').tipo, 'cierra');
  assert.deepEqual(C.estado('2026-12-25', 'Osuna'), { fecha: '2026-12-25', tipo: 'cierra', festivo: 'Navidad' });
  assert.equal(C.estado('2028-01-02'), null);
});

test('lo siguiente: el próximo domingo o festivo y la próxima apertura', () => {
  assert.equal(C.siguiente('2026-12-18', 'Osuna', (e) => e.tipo !== 'normal').fecha, '2026-12-20');
  assert.equal(C.siguiente('2026-12-20', '', (e) => e.tipo !== 'normal').fecha, '2026-12-25');
  assert.equal(C.siguiente('2027-02-07', 'Sevilla', (e) => e.tipo === 'abre').fecha, '2027-03-01');
});

test('los centros: abren cuando puede su pueblo, y con la hora que publican', () => {
  for (const c of CENTROS) assert.ok(C.MUNICIPIOS.includes(c.pueblo), c.nombre);
  const de = (fecha, nombre, pueblo) => centrosDelDia(fecha, pueblo).find((c) => c.nombre === nombre);
  assert.deepEqual(de('2026-12-20', 'IKEA').horas, ['11:00', '20:00']);
  // El 6 de diciembre abría Mairena y no la capital; el 8, al revés.
  assert.equal(de('2026-12-06', 'Metromar').abre, true);
  assert.equal(de('2026-12-06', 'Lagoh').abre, false);
  assert.equal(de('2026-12-08', 'Metromar').abre, false);
  assert.equal(de('2026-12-08', 'Lagoh').abre, true);
  // Sin hora publicada no se supone ninguna.
  assert.equal(de('2026-12-20', 'AireSur').horas, null);
  assert.equal(de('2026-12-24', 'Lagoh').horas, null);
  assert.deepEqual(de('2026-12-24', 'IKEA').horas, ['10:00', '15:00']);
  // En Navidad no se promete ni el cine.
  assert.equal(de('2026-12-25', 'Lagoh').ocio, false);
  assert.equal(de('2027-01-17', 'Lagoh').ocio, true);
  // Caducado, no sale; y el pueblo elegido va primero.
  assert.equal(de('2027-01-03', 'AireSur'), undefined);
  assert.deepEqual(centrosDelDia('2028-01-02'), []);
  assert.equal(centrosDelDia('2026-12-20', 'Utrera')[0].nombre, 'Almazara Plaza');
});

test('IKEA 2027: invierno, verano, aperturas y días que no abre', () => {
  const de = (fecha, nombre) => centrosDelDia(fecha).find((c) => c.nombre === nombre);
  assert.deepEqual(de('2027-01-13', 'IKEA').horas, ['10:00', '21:00']);
  assert.deepEqual(de('2027-01-05', 'IKEA').horas, ['10:00', '18:00']);
  assert.equal(de('2027-01-03', 'IKEA').abre, true);
  assert.deepEqual(de('2027-01-03', 'IKEA').horas, ['11:00', '20:00']);
  // Jueves Santo autorizado: abre con horario normal, no 11–20.
  assert.deepEqual(de('2027-03-25', 'IKEA').horas, ['10:00', '21:00']);
  // Verano: 10:00–22:00 de lunes a sábado; el domingo 4 de julio, 11–20.
  assert.deepEqual(de('2027-06-02', 'IKEA').horas, ['10:00', '22:00']);
  assert.deepEqual(de('2027-07-04', 'IKEA').horas, ['11:00', '20:00']);
  assert.deepEqual(de('2027-10-01', 'IKEA').horas, ['10:00', '21:00']);
  // Domingo autorizado en el que IKEA no abre: cerrado.
  assert.equal(de('2027-11-28', 'IKEA').abre, false);
  // Almazara todavía no ha publicado el calendario de 2027: caducado.
  assert.equal(de('2027-01-03', 'Almazara Plaza'), undefined);
  // Lunes 1 de marzo (Día de Andalucía): apertura de 11:00 a 20:00.
  assert.equal(de('2027-03-01', 'IKEA').abre, true);
  assert.deepEqual(de('2027-03-01', 'IKEA').horas, ['11:00', '20:00']);
  assert.deepEqual(de('2027-08-16', 'IKEA').horas, ['11:00', '20:00']);
  assert.deepEqual(de('2027-05-02', 'IKEA').horas, ['11:00', '20:00']);
  assert.deepEqual(de('2027-09-30', 'IKEA').horas, ['10:00', '22:00']);
});

test('un centro a cada hora', () => {
  const h = ['10:00', '22:00'];
  assert.equal(ahora(h, '09:59'), 'Abre a las 10:00');
  assert.equal(ahora(h, '10:00'), 'Abierto ahora');
  assert.equal(ahora(h, '22:00'), 'Ya ha cerrado');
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

test('un día cualquiera no tiene aviso', () => {
  assert.equal(C.avisoComercio(sevilla('2026-12-10T12:00')), null);
});

test('de madrugada cuenta el día de Sevilla, no el de UTC', () => {
  // 0:30 del lunes 7 en Sevilla son las 23:30 del domingo en UTC.
  assert.equal(C.avisoComercio(sevilla('2026-12-07T00:30')).titulo, 'Hoy abren las tiendas');
});

test('fuera del calendario no se inventa nada', () => {
  assert.equal(C.diaComercial('2028-01-01'), null);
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

const CENTROS_APP = new URL('../../sevitime/lib/data/centros_comerciales.dart', import.meta.url);
test('los centros comerciales son los mismos que en la app', { skip: !existsSync(CENTROS_APP) && 'sin el repo de la app al lado' }, () => {
  const { verificado, centros } = JSON.parse(readFileSync(CENTROS_APP, 'utf8').match(/r'''([\s\S]*?)'''/)[1]);
  assert.deepEqual(CENTROS, centros);
  assert.equal(globalThis.SeviCentros.VERIFICADO, verificado);
});

test('los centros de Supabase se usan si son más nuevos, y no si son más viejos o están rotos', () => {
  const { usarRemoto, VERIFICADO } = globalThis.SeviCentros;
  const copia = JSON.parse(JSON.stringify(CENTROS));
  const con = (verificado, centros) => JSON.stringify({ verificado, centros });
  assert.equal(usarRemoto('no es json'), false);
  assert.equal(usarRemoto(con('2026-01-01', [])), false);
  assert.equal(usarRemoto(con('2027-01-02', [{ ...copia[0], pueblo: 'Cádiz' }])), false);
  assert.equal(usarRemoto(con('2027-01-02', [{ ...copia[0], web: 'javascript:1' }])), false);
  assert.deepEqual(CENTROS, copia);
  assert.equal(usarRemoto(con('2027-01-02', [copia[0]])), true);
  assert.equal(CENTROS.length, 1);
  assert.equal(usarRemoto(con(VERIFICADO, copia)), true);
  assert.deepEqual(CENTROS, copia);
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

test('Nochevieja y Reyes: dice lo mismo que el calendario y se va al pasar', async () => {
  const { fiestas } = await import('./generar_tiendas.mjs');
  const t = fiestas();
  assert.match(t, /Jueves 31 de diciembre, Nochevieja: abren/);
  assert.match(t, /Viernes 1 de enero, Año Nuevo: cierran/);
  assert.match(t, /Miércoles 6 de enero, Reyes: cierran/);
  assert.match(t, /IKEA, de 10:00 a 15:00/);
  assert.match(t, /data-hasta="2027-01-10T22:00:00\+01:00"/);
});
