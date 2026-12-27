// En la página de un pueblo, la lista de ahora empujaba los horarios y las
// demás farmacias (CLS 0,44 en Dos Hermanas, 27-dic-2026). Lo de debajo espera
// a la lista, y tiene que acabar saliendo también si la red falla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lee = (r) => readFileSync(new URL('../' + r, import.meta.url), 'utf8');

test('lo de debajo de la lista espera, y sale con datos o sin ellos', () => {
  for (const p of ['index.html', 'dos-hermanas/index.html']) {
    assert.match(lee('farmacias-de-guardia/' + p),
      /main\[data-pueblo\]:not\(\.cargada\) :is\(\.fg-franjas, \.fg-todas, \.fg-otros, \.fg-pie\) \{ display: none; \}/);
  }
  assert.match(lee('farmacias-de-guardia/farmacias.js'),
    /\.catch\(function \(\) \{[^}]*\}\)\s*(\/\/[^\n]*\s*)*\.then\(function \(\) \{[^}]*classList\.add\('cargada'\)/);
});
