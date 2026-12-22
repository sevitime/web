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
