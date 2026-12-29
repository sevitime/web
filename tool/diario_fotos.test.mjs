// Las fotos del diario de Explorar van directas a su dirección final y sin
// cookies; si Commons no contesta, se usa la dirección de siempre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const diario = readFileSync('diario.js', 'utf8');
const trozo = diario.slice(diario.indexOf('  var ESPERA_COMMONS_MS'), diario.indexOf('  function tarjetaEfemeride('));
const VIEJA = 'https://commons.wikimedia.org/wiki/Special:FilePath/Puente_Barqueta.jpg?width=960';
const NUEVA = 'https://upload.wikimedia.org/wikipedia/commons/b/bc/Puente_Barqueta.jpg';

function montar(fetch) {
  const img = () => ({
    oyentes: {},
    addEventListener(t, f) { this.oyentes[t] = f; },
    removeAttribute(n) { if (n === 'crossorigin') delete this.crossOrigin; },
  });
  return new Function('fetch', 'document', 'setTimeout',
    trozo + '; return { fotosDirectas, fotoDiario };')(fetch, { createElement: img },
    (f) => setTimeout(f, 20).unref?.());
}
const fila = { imagen_url: VIEJA, foto_credito: 'Autor' };
const responde = (thumburl) => async () => ({ ok: true, json: async () =>
  ({ query: { pages: [{ title: 'File:Puente Barqueta.jpg', imageinfo: [{ thumburl }] }] } }) });

test('usa la dirección final, en anónimo, y vuelve a la de siempre si falla', async () => {
  const d = montar(responde(NUEVA));
  const img = d.fotoDiario(fila, 'x', await d.fotosDirectas([fila, null]), true);
  assert.equal(img.src, NUEVA);
  assert.equal(img.crossOrigin, 'anonymous');
  assert.equal(img.loading, undefined);
  img.oyentes.error();
  assert.equal(img.src, VIEJA);
  assert.equal(img.crossOrigin, undefined);
});

test('sin respuesta, con error o con una dirección rara, la de siempre', async () => {
  const casos = [
    async () => { throw new Error('sin red'); },
    responde('https://otro.example/x.jpg'),
    () => new Promise((ok) => { setTimeout(ok, 200); }),
  ];
  for (const f of casos) {
    const d = montar(f);
    assert.equal(d.fotoDiario(fila, 'x', await d.fotosDirectas([fila]), false).src, VIEJA);
  }
});

test('sin crédito no se pregunta nada', async () => {
  const d = montar(() => { throw new Error('no debía preguntar'); });
  assert.deepEqual(await d.fotosDirectas([{ imagen_url: VIEJA }]), {});
});
