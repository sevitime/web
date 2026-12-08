// Pruebas de eventos/para_ninos.js: los mismos casos que
// test/utils/para_ninos_test.dart en la app, y la regla tiene que ser la
// misma que la de lib/utils/para_ninos.dart.
//
//   node --test tool/para_ninos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

await import('../eventos/para_ninos.js');
const N = globalThis.SeviNinos;
const e = (nombre, descripcion = '', categoria = 'Cultura') => ({ nombre, descripcion, categoria });

test('lo que es para niños', () => {
  for (const x of [
    e('Teatro infantil en Sevilla fin de semana del 11 al 13'),
    e('Cantajuego con Yo quiero ser'),
    e('Hora del cuento en la biblioteca de Tomares'),
    e('Belén viviente de Sevilla Este'),
    e('Pista de hielo del Prado de San Sebastián'),
    e('Cabalgata de Reyes'),
    e('Yincanas en el parque de María Luisa'),
    e('El libro de la selva', 'Un musical para toda la familia.'),
    e('Setalandia', '', 'Infantil'),
    e('Títeres en la Alameda'),
    e('Concierto familiar de Navidad'),
    e('Cuentos en la biblioteca', 'Actividad para niños de 4 a 8 años.'),
    e('Planes con peques'),
    e('Taller', 'Para niños y niñas a partir de 6 años.'),
  ]) assert.equal(N.esParaNinos(x), true, x.nombre);
});

test('lo que no lo es', () => {
  for (const x of [
    e('Madness', 'El musical de la banda británica.'),
    e('HOLA RAFFAELLA', 'Un musical homenaje.'),
    e('Visitas escolares en el Real Alcázar de Sevilla', '', 'Infantil'),
    e('Taller de ImproDanza'),
    e('Cena de empresa familiar'),
    e('Monólogo', 'Para adultos. +18'),
  ]) assert.equal(N.esParaNinos(x), false, x.nombre);
});

const DART = resolve(fileURLToPath(import.meta.url), '../../../sevitime/lib/utils/para_ninos.dart');
test('la regla es la de la app', { skip: !existsSync(DART) && 'sin el repo de la app' }, () => {
  const dart = readFileSync(DART, 'utf8');
  const regla = (nombre) => {
    const bloque = new RegExp(`final ${nombre} = RegExp\\(([\\s\\S]*?)\\);`).exec(dart)[1];
    return [...bloque.matchAll(/r'([^']*)'/g)].map((m) => m[1]).join('');
  };
  assert.equal(regla('_si'), N.SI.source);
  assert.equal(regla('_noEs'), N.NO_ES.source);
});
