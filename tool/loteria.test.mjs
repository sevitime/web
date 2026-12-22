// La página de la Lotería lee el texto de la tarjeta de la app: si el
// redactor de la Edge Function cambia, esto lo avisa.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../loteria/loteria.js';

const { leer, cuantos } = globalThis.SeviLoteria;
const REDACTOR = new URL('../../sevitime/supabase/functions/loteria-navidad/loteria.mjs', import.meta.url);

test('la tarjeta de la mañana no tiene ningún premio', () => {
  assert.equal(cuantos(leer('El sorteo empieza a las 9:00 en el Teatro Real.\nMás en sevitime.com/loteria')), 0);
  assert.equal(cuantos(leer(undefined)), 0);
});

test('entiende lo que escribe la función de la app', { skip: !existsSync(REDACTOR) }, async () => {
  const { redactar } = await import(REDACTOR);
  const p = (numero, donde = '') => ({ numero, donde });
  const t = redactar([[p('01234', 'Vendido en León')], [], [p('90693')], [p('78477'), p('25508')],
    [p('23112', 'En Dos Hermanas (Sevilla)'), p('60649')]]);
  const r = leer(t.cuerpo);
  assert.deepEqual(r.map((x) => x.numeros), [['01234'], [], ['90693'], ['78477', '25508'], ['23112', '60649']]);
  assert.deepEqual(r[0].donde, ['Vendido en León']);
  assert.deepEqual(r[4].donde, ['23112: En Dos Hermanas (Sevilla)']);
  assert.equal(cuantos(r), 6);
  assert.match(t.cuerpo, /sevitime\.com\/loteria/);
});

test('se llega desde la portada y desde el menú, y los dos atajos caducan', () => {
  assert.match(readFileSync('index.html', 'utf8'), /href="\/loteria\/" data-hasta="2026-12-23T00:00:00\+01:00"/);
  assert.match(readFileSync('nav.js', 'utf8'), /\['\/loteria\/', '[^']+', '2026-12-23T00:00:00\+01:00'\]/);
});

const NINO = new URL('../../sevitime/supabase/functions/loteria-nino/nino.mjs', import.meta.url);
test('el Niño: entiende lo que escribe su función, reintegros incluidos', { skip: !existsSync(NINO) }, async () => {
  const { redactar } = await import(NINO);
  const p = (numero, donde = '') => ({ numero, donde });
  const t = redactar([[p('06703', 'Ha caído en 16 comunidades')], [], [p('32615')], [p('3'), p('1'), p('0')]]);
  const r = leer(t.cuerpo, 'nino');
  assert.deepEqual(r.map((x) => x.numeros), [['06703'], [], ['32615'], ['3', '1', '0']]);
  assert.deepEqual(r[0].donde, ['Ha caído en 16 comunidades']);
  assert.match(t.cuerpo, /sevitime\.com\/loteria-nino/);
  assert.equal(cuantos(leer('El sorteo es a las 12:00.\nTambién en sevitime.com/loteria-nino.', 'nino')), 0);
});

test('el Niño: se llega desde la portada y desde el menú, y caducan', () => {
  assert.match(readFileSync('index.html', 'utf8'), /href="\/loteria-nino\/" data-hasta="2027-01-07T12:00:00\+01:00"/);
  assert.match(readFileSync('nav.js', 'utf8'), /\['\/loteria-nino\/', '[^']+', '2027-01-07T12:00:00\+01:00'\]/);
});
