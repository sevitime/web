// Un PC no tiene GPS y el navegador da la posición del proveedor, a
// kilómetros. Toda página que lea la ubicación tiene que mirar su margen de
// error antes de usarla (22-dic-2026, visto en la Cabalgata).
//
//   node --test tool/ubicacion_precisa.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('nadie usa la ubicación sin mirar su precisión', () => {
  const ficheros = execFileSync('git', ['grep', '-lE', '(getCurrentPosition|watchPosition)\\(',
    '--', '*.js', '*.html', ':!libs', ':!admin'], { encoding: 'utf8' }).trim().split('\n');
  assert.ok(ficheros.length > 8, ficheros.join());
  const sinMirar = ficheros.filter((f) => !readFileSync(f, 'utf8').includes('accuracy'));
  assert.deepEqual(sinMirar, []);
});
