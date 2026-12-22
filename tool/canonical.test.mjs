// Toda página que Google pueda indexar dice cuál es su dirección. Sin eso,
// `/privacidad/borrar-cuenta` y `/privacidad/borrar-cuenta.html` (GitHub Pages
// sirve las dos) le parecían dos páginas repetidas (Search Console, 22-dic-2026).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
// `/lugar/?k=…` es una página para muchos sitios: lo pone `lugar/ficha.js`.
const APARTE = ['lugar/index.html'];

test('las páginas indexables llevan canonical', () => {
  const paginas = readdirSync(RAIZ, { recursive: true })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.html') && !/(^|\/)(node_modules|\.git|admin)\//.test(f) &&
      !f.split('/').pop().startsWith('_') && !APARTE.includes(f));
  assert.ok(paginas.length > 100);
  const sin = paginas.filter((f) => {
    const html = readFileSync(RAIZ + f, 'utf8');
    return !/<meta[^>]*name="robots"[^>]*noindex/.test(html) &&
      !/<link[^>]*rel="canonical"[^>]*href="https:\/\/sevitime\.com\//.test(html);
  });
  assert.deepEqual(sin, []);
});
