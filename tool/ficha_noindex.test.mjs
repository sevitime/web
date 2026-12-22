// Que falle una descarga no puede sacar una ficha de Google.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const js = readFileSync(new URL('../lugar/ficha.js', import.meta.url), 'utf8');

test('noindex solo cuando los datos llegaron y el sitio no está', () => {
  assert.equal(js.match(/'noindex'/g).length, 1);
  assert.match(js, /if \(seguro && !claveFija\) meta\('name', 'robots', 'noindex'\)/);
  assert.match(js, /\.catch\(function \(\) \{ noEncontrado\(false\); \}\)/);
  assert.doesNotMatch(js, /noEncontrado\(\);|catch\(noEncontrado\)/);
});
