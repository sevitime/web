// Un buscador lee también lo que está oculto. El 27-dic-2026 uno contó que la
// Cabalgata «ya ha pasado», y las 550 fichas llevaban «No encontramos ese
// sitio». Los avisos así los escribe el script cuando tocan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const lee = (r) => readFileSync(new URL(r, raiz), 'utf8');

test('las fichas no llevan escrito que el sitio no existe', () => {
  const fichas = readdirSync(new URL('sitio/', raiz), { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => `sitio/${d.name}/index.html`);
  assert.ok(fichas.length > 100);
  for (const f of ['lugar/index.html', ...fichas]) {
    const cuerpo = lee(f).replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(!/No encontramos ese sitio|Todavía no tiene reseñas/.test(cuerpo), f);
  }
  assert.match(lee('lugar/ficha.js'), /No encontramos ese sitio/);
});
