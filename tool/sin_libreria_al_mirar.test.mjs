// Quien entra a mirar un evento o el cuadro de honor sin sesión no tiene que
// bajar supabase-js (216 KB): las lecturas públicas van por `SEVI.leer`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('ni el molde de evento, ni el cuadro de honor, ni un perfil traen la librería', () => {
  for (const f of ['evento/_plantilla.html', 'ranking/index.html', 'eventos/index.html', 'perfil/index.html']) {
    assert.ok(!leer(f).includes('supabase.min.js'), f);
  }
});

function montar(guardado) {
  const pedidas = [];
  const scripts = [];
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
    createElement: () => ({}), head: { appendChild: (s) => scripts.push(s.src) } };
  const claves = Object.keys(guardado);
  const localStorage = { length: claves.length, key: (i) => claves[i], getItem: (k) => guardado[k] ?? null, setItem() {}, removeItem() {}, ...guardado };
  const window = { location: { search: '', hash: '', href: 'https://sevitime.com/', pathname: '/', origin: 'https://sevitime.com' }, addEventListener() {} };
  const fetch = async (u, o) => { pedidas.push([u, o.body]); return { ok: true, json: async () => [{ x: 1 }] }; };
  new Function('window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'location', leer('auth.js'))(
    window, document, localStorage, localStorage, fetch, window.location);
  return { window, pedidas, scripts };
}

test('sin sesión se pregunta directamente, sin bajar nada', async () => {
  const { window, pedidas, scripts } = montar({});
  assert.deepEqual(await window.SEVI.leer('fn_x', { p: 1 }), { data: [{ x: 1 }], error: null });
  assert.match(pedidas[0][0], /\/rest\/v1\/rpc\/fn_x$/);
  assert.equal(pedidas[0][1], '{"p":1}');
  assert.deepEqual(scripts, []);
});

test('la cuenta no pregunta lo mismo en cada repintado', () => {
  const auth = leer('auth.js');
  assert.ok(!/sb\.rpc\('fn_(es_admin|mis_puntos)'/.test(auth));
  const cuerpo = auth.match(/var respuestas = \{\};\n  function preguntar[\s\S]*?\n  \}/)[0];
  let n = 0;
  const preguntar = new Function('sb', cuerpo + '; return preguntar;')({ rpc: async () => { n++; return { data: true, error: null }; } });
  preguntar('a', '1'); preguntar('a', '1'); assert.equal(n, 1);
  preguntar('a', '2'); preguntar('b', '1'); assert.equal(n, 3);
});
