// El bloque «SeviTime, en tu Android» del final de las páginas de información.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const nav = readFileSync(new URL('../nav.js', import.meta.url), 'utf8');
const trozo = nav.slice(nav.indexOf('// La app, al final de las páginas'), nav.indexOf('// Lo de temporada que va escrito'));

function abrir(pathname, { ios = false, instalada = false } = {}) {
  let puesto = null;
  const nodo = (t) => ({ t, hijos: [], append(...h) { this.hijos.push(...h); }, appendChild(h) { this.hijos.push(h); }, setAttribute() {} });
  const window = { location: { pathname }, SeviIOS: { es: ios }, matchMedia: () => ({ matches: instalada }), addEventListener: (_, f) => f() };
  const document = { createElement: nodo, querySelector: (s) => (s === 'main' ? { insertAdjacentElement: (_, c) => { puesto = c; } } : null) };
  new Function('window', 'document', 'setTimeout', trozo)(window, document, (f) => f());
  return puesto;
}

test('sale con su motivo y dice de qué página viene', () => {
  for (const [ruta, campana] of [['/tiendas-festivos/', 'tiendas-festivos'], ['/farmacias-de-guardia/ecija/', 'farmacias-de-guardia'], ['/evento/x/', 'evento'], ['/cabalgata/pueblos/', 'cabalgata']]) {
    const caja = abrir(ruta);
    assert.ok(caja, ruta);
    const referrer = new URL(caja.hijos[1].href).searchParams.get('referrer');
    assert.equal(referrer, 'utm_source=sevitime.com&utm_campaign=' + campana);
  }
});

test('no sale en iPhone, ni instalada, ni donde ya hay otro', () => {
  assert.equal(abrir('/tiendas-festivos/', { ios: true }), null);
  assert.equal(abrir('/tiendas-festivos/', { instalada: true }), null);
  for (const r of ['/', '/cabalgata/', '/lugar/', '/ajustes/', '/mapa/', '/constructor/']) assert.equal(abrir(r), null, r);
});
